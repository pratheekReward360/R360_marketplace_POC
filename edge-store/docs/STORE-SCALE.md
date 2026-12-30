# The store at 500,000 products

The browser never holds the product list. It asks `/api/store/...` for one page at a time.

- **Categories** are data (`packages/mocks/src/catalogue/taxonomy.ts`): 19 departments, 80 categories, 491 sub-categories. Menu, category pages, breadcrumbs, filters and search all read them.
- **Products** sit in SQLite, built into Node 22.13 and later (`catalogue/db.ts`). Lists read an index and continue from a cursor; filter counts come from a summary table.
- **The demo** holds 501 real products, loaded in memory when the server starts. Generated records are never loaded for it.

## Test

`npx tsx packages/mocks/scripts/store-scale-test.ts <file outside the repo> 500000`

It generates records, times each kind of request with an empty cache, then checks 200 random filtered lists against plain counts and walks them page by page. To open the site itself on that file: `STORE_SCALE_TEST_DB=<file> npx next start`.

Measured on a Mac Studio, one user at a time, 500,000 products and 8,944 brands (27 December 2026): slowest first request 0.22 s, most under 0.1 s, repeats a few thousandths of a second. Not measured: many users at once, or a hosted server.

## Before going live

Replace `catalogue/db.ts` with the bank's hosted database and search service (the page contract stays the same), with a product feed, live stock and prices.
