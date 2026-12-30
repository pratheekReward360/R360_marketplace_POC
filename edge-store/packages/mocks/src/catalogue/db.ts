import { filterValues } from './presentation';
import { TAXONOMY } from './taxonomy';
import { joined, norm } from './words';

/**
 * The product database: SQLite, built into Node, so there is nothing to install or pay for.
 * The demo fills it in memory when the server starts. A real store would point the same queries at a hosted database.
 *
 * Built for size: a page of products is read straight off an index, whatever the total, and filter counts come from a
 * summary table (`tally`) instead of counting products. `rank` is the featured order, set when products are loaded, with
 * out-of-stock products last, so the default order needs no sorting at all.
 */

export type Row = Record<string, string | number | null>;
interface Statement {
  all(...args: unknown[]): Row[];
  get(...args: unknown[]): Row | undefined;
  run(...args: unknown[]): unknown;
}
export interface Database {
  exec(sql: string): void;
  prepare(sql: string): Statement;
}

export function openFile(path: string): Database {
  // Asked for at run time so bundlers leave it alone.
  const sqlite = process.getBuiltinModule('node:sqlite') as unknown as { DatabaseSync: new (path: string) => Database } | undefined;
  if (!sqlite) throw new Error('The product database needs Node 22.13 or newer.');
  return new sqlite.DatabaseSync(path);
}

/** One product on its way into the database. */
export interface Item {
  id: string;
  brand: string;
  name: string;
  /** sub-category id */
  leaf: string;
  points: number;
  /** what it normally costs, when it costs less right now */
  usual: number | null;
  days: number;
  outOfStock: boolean;
  /** days since it joined the store */
  age: number;
  /** extra words to find it by */
  words: string;
  /** facts to filter on: label, value */
  specs: [string, string][];
  /** sizes to choose from */
  sizes: string[];
  /** what a card needs, and the rest of the product page (JSON) */
  card: string;
  full: string;
}

/** Edges used by the points filters and the points shops. A range that starts and ends on these is counted without touching products. */
export const EDGES = [2500, 5000, 10000, 15000, 25000, 50000];
/** Band 2i+1 is exactly edge i; the even bands lie between edges. */
const bandSql = `CASE ${EDGES.map((e, i) => `WHEN points < ${e} THEN ${i * 2} WHEN points = ${e} THEN ${i * 2 + 1}`).join(' ')} ELSE ${EDGES.length * 2} END`;

/** The four places a list can be opened at, and what the next level down is called in the table. */
export const LEVELS = [
  { col: null, child: 'd' },
  { col: 'd', child: 'c' },
  { col: 'c', child: 's' },
  { col: 's', child: 's' },
] as const;

export function createTables(db: Database) {
  db.exec(`
    CREATE TABLE brand(k INTEGER PRIMARY KEY, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE p(rank INTEGER PRIMARY KEY, id TEXT NOT NULL, d INTEGER NOT NULL, c INTEGER NOT NULL, s INTEGER NOT NULL, b INTEGER NOT NULL,
      points INTEGER NOT NULL, usual INTEGER, days INTEGER NOT NULL, oos INTEGER NOT NULL, added INTEGER NOT NULL, band INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE doc(rank INTEGER PRIMARY KEY, card TEXT NOT NULL, full TEXT NOT NULL);
    CREATE VIRTUAL TABLE words USING fts5(t, content='', columnsize=0, detail=none, prefix='2 3 4', tokenize='unicode61 remove_diacritics 2');
    CREATE TABLE tally(node INTEGER NOT NULL, child INTEGER NOT NULL, b INTEGER NOT NULL, band INTEGER NOT NULL, days INTEGER NOT NULL, oos INTEGER NOT NULL, n INTEGER NOT NULL);
    CREATE TABLE spec(rank INTEGER NOT NULL, label TEXT NOT NULL, value TEXT NOT NULL);
    CREATE TABLE place(node INTEGER PRIMARY KEY, n INTEGER NOT NULL, low INTEGER NOT NULL, top INTEGER NOT NULL);
  `);
}

/** Loads products already in featured order (best first, out of stock last). */
export function load(db: Database, items: Iterable<Item>) {
  const brands = new Map<string, number>();
  const addBrand = db.prepare('INSERT INTO brand(k, name) VALUES (?, ?)');
  const addProduct = db.prepare('INSERT INTO p(rank, id, d, c, s, b, points, usual, days, oos, added) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const addDoc = db.prepare('INSERT INTO doc(rank, card, full) VALUES (?,?,?)');
  const addWords = db.prepare('INSERT INTO words(rowid, t) VALUES (?,?)');
  const addSpec = db.prepare('INSERT INTO spec(rank, label, value) VALUES (?,?,?)');
  let rank = 0;
  db.exec('BEGIN');
  for (const x of items) {
    const s = TAXONOMY.byId.get(x.leaf)!;
    const c = s.parent!;
    const d = c.parent!;
    let b = brands.get(x.brand);
    if (!b) {
      b = brands.size + 1;
      brands.set(x.brand, b);
      addBrand.run(b, x.brand);
    }
    rank += 1;
    addProduct.run(rank, x.id, d.k, c.k, s.k, b, x.points, x.usual, x.days, Number(x.outOfStock), x.age);
    addDoc.run(rank, x.card, x.full);
    const facts = new Set<string>();
    for (const [label, value] of x.specs) {
      if (label === 'Brand' || (label === 'Size' && x.sizes.length)) continue;
      for (const v of filterValues(label, value, s)) if (v.length <= 40) facts.add(`${label}|${v}`);
    }
    for (const size of x.sizes) for (const v of filterValues('Size', size, s)) facts.add(`Size|${v}`);
    for (const f of facts) addSpec.run(rank, f.slice(0, f.indexOf('|')), f.slice(f.indexOf('|') + 1));
    addWords.run(rank, norm(`${x.brand} ${x.name} ${d.name} ${c.name} ${s.name} ${x.words} ${joined(x.brand).join(' ')}`));
  }
  db.exec('COMMIT');
}

/** Indexes and summary counts. Run once after loading. */
export function finish(db: Database) {
  db.exec(`UPDATE p SET band = ${bandSql}`);
  db.exec('CREATE UNIQUE INDEX p_id ON p(id)');
  db.exec('CREATE INDEX p_b ON p(b)');
  db.exec('CREATE INDEX spec_rank ON spec(rank, label, value)');
  db.exec('CREATE INDEX spec_value ON spec(label, value, rank)');
  db.exec('CREATE INDEX p_deal ON p(usual) WHERE usual IS NOT NULL');
  for (const { col, child } of LEVELS) {
    const lead = col ? `${col}, ` : '';
    const name = col ?? 'all';
    // points order; carries every column the filter counts need, so counting never opens the product rows
    db.exec(`CREATE INDEX p_${name}_points ON p(${lead}oos, points, rank, b, days, band, ${child})`);
    db.exec(`CREATE INDEX p_${name}_added ON p(${lead}oos, added, rank)`);
    if (col) db.exec(`CREATE INDEX p_${name} ON p(${col})`);
    db.exec(`INSERT INTO tally SELECT ${col ?? '0'}, ${child}, b, band, days, oos, COUNT(*) FROM p GROUP BY ${col ? `${col}, ` : ''}${child}, b, band, days, oos`);
    if (col) db.exec(`INSERT INTO place SELECT ${col}, COUNT(*), MIN(points), MIN(rank) FROM p GROUP BY ${col}`);
  }
  db.exec('CREATE INDEX tally_node ON tally(node, child, b, band, days, oos, n)');
  db.exec('UPDATE brand SET n = (SELECT COUNT(*) FROM p WHERE p.b = brand.k)');
  db.exec("INSERT INTO words(words) VALUES('optimize')");
  db.exec("CREATE VIRTUAL TABLE vocabulary USING fts5vocab('words', 'row')");
  db.exec('ANALYZE');
}
