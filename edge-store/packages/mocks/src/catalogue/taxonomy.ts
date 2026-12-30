/**
 * The store's category structure: department → category → sub-category.
 * This list is the only place it is written down. The menu, the category browser, breadcrumbs, filters and search all read
 * it from the server, so adding a line here (or loading it from the merchandising system) is all it takes.
 *
 * Department and category ids are part of page addresses. When one goes, say in MOVED where its address opens.
 * Products that came from a department the store no longer has are placed by merge.ts.
 * A sub-category's id is its category's id plus its own name, e.g. "audio-headphones". One that moved to another category
 * keeps the id it had: "audio:Headphones" is audio-headphones, wherever it is listed. "=" gives it another name on the page.
 */
export interface Node {
  /** number used inside the product tables */
  k: number;
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent: Node | null;
  children: Node[];
  blurb: string;
  icon: string;
  /** The kind of product: what a sub-category's id starts with. Facts, filters and delivery follow it, not the category it is listed in. */
  kind: string;
}

type Category = [id: string, name: string, subs: string];
type Department = [id: string, name: string, blurb: string, icon: string, categories: Category[]];

const DEPARTMENTS: Department[] = [
  ['mobile', 'Mobile', 'Smartphones, power banks and holders', 'phone', [
    ['phones', 'Mobiles', 'Smartphones|Basic phones'],
    ['phone-accessories', 'Mobile Accessories', 'phones:Power banks|phones:Phone holders|phones:Chargers & cables|phones:Cases & covers|phones:Screen protectors'],
  ]],
  ['electronics', 'Electronics', 'Laptops, TVs, tablets, audio and cameras', 'headphones', [
    ['computers', 'Laptops & computers', 'Laptops|Desktops|Monitors|Printers & scanners'],
    ['tablets', 'Tablets', 'phones:Tablets'],
    ['tv-gaming', 'TV & gaming', 'Televisions|Game consoles|Controllers & wheels|VR headsets|Video games|TV mounts & cables'],
    ['wearables', 'Wearables', 'Smartwatches|Running & sports watches|Fitness bands|Smart rings|Straps & chargers'],
    ['headphones', 'Headphones & Earphones', 'audio:Headphones|audio:Earbuds|tv-gaming:Gaming headsets'],
    ['audio', 'Speakers & Audio', 'Portable speakers|Soundbars|Home audio|Party speakers|Microphones|Turntables|Studio monitors|Audio interfaces|Microphone stands'],
    ['computer-accessories', 'Computer Accessories', 'tv-gaming:Gaming mice & keyboards|computers:Keyboards & mice|computers:Storage & drives|computers:Wi-Fi & networking|computers:Computer parts|computers:Webcams|computers:Laptop accessories|computers:Power strips'],
    ['cameras', 'Cameras & Accessories', 'Mirrorless & DSLR|Compact & vlogging|Instant cameras|Action & 360 cameras|Drones|Lenses|Tripods & gimbals|Memory cards|Camera bags|Dash cams'],
    ['projectors', 'Projectors & Streaming Devices', 'tv-gaming:Projectors|tv-gaming:Streaming devices'],
    ['smart-home', 'Smart home', 'Smart speakers|Smart displays|Security cameras|Video doorbells|Smart plugs & switches|Smart locks|Sensors'],
  ]],
  ['home-kitchen', 'Home & Kitchen', 'Cookware, bedding, lighting and décor', 'home', [
    ['cookware', 'Cookware & Bakeware', 'Pots, pans & tawas|Pressure cookers|Bakeware'],
    ['bottles', 'Bottles, Flasks & Mugs', 'cookware:Bottles & flasks|cookware:Mugs & glasses'],
    ['kitchen-storage', 'Kitchen Storage & Lunch Boxes', 'school:Lunch boxes|cookware:Kitchen storage'],
    ['tableware', 'Tableware & Serveware', 'cookware:Dinner sets & bowls'],
    ['kitchen-tools', 'Kitchen Tools & Knives', 'cookware:Knives & kitchen tools'],
    ['bed-bath', 'Bed, Bath & Furnishing', 'Bedsheets|Cushions & covers|Quilts & blankets|Pillows|Towels|Curtains|Rugs & mats|Table linen|Mattress protectors'],
    ['decor', 'Home Décor & Fragrance', 'Candles & home fragrance|Vases & showpieces|Mirrors|Wall art & frames|Clocks|Plants & planters|Festive décor'],
    ['lighting', 'Lighting & Electricals', 'decor:Lamps|decor:Smart lighting|decor:Ceiling lights|decor:Outdoor lights'],
    ['home-storage', 'Storage & cleaning', 'Wardrobe organisers|Boxes & baskets|Laundry|Mops & brushes|Bins|Shoe racks'],
  ]],
  ['large-appliances', 'Appliances', 'Mixers, air fryers, fridges, washing machines and ACs', 'fridge', [
    ['mixers', 'Mixers, Juicers & Blenders', 'appliances:Mixers & blenders'],
    ['air-fryers', 'Air Fryers, Ovens & Grills', 'appliances:Air fryers & ovens'],
    ['kettles', 'Kettles & Electric Cookers', 'appliances:Kettles & toasters|appliances:Electric cookers'],
    ['coffee-makers', 'Coffee & Tea Makers', 'appliances:Coffee machines|cookware:Coffee & tea makers'],
    ['cooktops', 'Cooktops & Gas Stoves', 'kitchen-large:Hobs & cooktops'],
    ['home-care', 'Irons, Steamers & Vacuums', 'appliances:Vacuum cleaners|appliances:Irons & steamers|appliances:Pressure washers|appliances:Sewing machines'],
    ['climate', 'Heating, Cooling & Air Quality', 'air-conditioners:Air coolers|appliances:Air purifiers|appliances:Fans & heaters'],
    ['white-goods', 'Large Appliances', 'refrigerators:Single door=Single-door refrigerators|refrigerators:Double door=Double-door refrigerators|refrigerators:Side by side=Side-by-side refrigerators|refrigerators:Mini fridges|refrigerators:Freezers|laundry-machines:Front load=Front-load washing machines|laundry-machines:Top load=Top-load washing machines|laundry-machines:Semi-automatic=Semi-automatic washing machines|laundry-machines:Washer dryers|laundry-machines:Dryers|air-conditioners:Split AC=Split air conditioners|air-conditioners:Window AC=Window air conditioners|air-conditioners:Portable AC=Portable air conditioners|kitchen-large:Chimneys|kitchen-large:Dishwashers|kitchen-large:Microwaves|kitchen-large:Built-in ovens|appliances:Water purifiers'],
  ]],
  ['travel-gear', 'Travel', 'Suitcases, backpacks and duffles', 'luggage', [
    ['luggage', 'Luggage & Trolley Bags', 'Cabin suitcases|Check-in suitcases|Trunks|Luggage sets|Kids’ luggage|Garment bags|Bike touring bags'],
    ['backpacks', 'Backpacks', 'Everyday backpacks|Travel backpacks & rucksacks'],
    ['laptop-bags', 'Laptop & Messenger Bags', 'backpacks:Laptop backpacks|bags:Work & laptop bags'],
    ['duffles', 'Duffle Bags', 'backpacks:Duffels & weekenders|backpacks:Gym bags'],
    ['accessories-travel', 'Travel Accessories', 'Packing cubes & pouches|Passport & card holders|Neck pillows|Locks & scales|Luggage trackers|Power banks & adapters|Travel towels|Waist pouches|Umbrellas'],
  ]],
  ['beauty-wellness', 'Beauty & Personal Care', 'Fragrances, skincare, grooming and personal care', 'sparkles', [
    ['fragrance', 'Fragrances', 'Eau de parfum|Eau de toilette & cologne|Body mists|Perfume gift sets|Attars|Deodorants'],
    ['skincare', 'Skincare', 'Serums & face oils|Moisturisers|Cleansers & toners|Sunscreen|Lip care|Face masks|Eye care|Body lotions'],
    ['makeup', 'Makeup', 'Lipstick|Foundation & face|Mascara, kajal & eyes|Nail polish|Brushes & tools|Makeup kits'],
    ['bath-body', 'Bath & Body', 'Shower gels|Soaps|grooming:Shampoo & conditioner|grooming:Hair oils|grooming:Hair colour|Bath salts|Body scrubs|Hand care|Gift hampers'],
    ['grooming', 'Grooming Appliances', 'Hair dryers & stylers|Shavers & trimmers|Razors & shaving kits|Hair removal'],
    ['personal-care', 'Personal care', 'Weighing scales|Heating pads|Baby skincare|Wet wipes|oral-care:Toothpaste|oral-care:Toothbrush heads|grooming:Electric toothbrushes|oral-care:Water flossers|oral-care:Mouthwash'],
  ]],
  ['fashion', 'Fashion Accessories', 'Watches, bags, sunglasses and jewellery', 'watch', [
    ['watches', 'Watches', 'Everyday watches|Chronographs|Automatic watches|Digital & sports watches|Watch straps|Watch boxes'],
    ['bags', 'Handbags, Slings & Wallets', 'Handbags & satchels|Totes|Crossbody & sling bags|Wallets|Clutches|Potlis|accessories:Belts'],
    ['eyewear', 'Eyewear', 'accessories:Sunglasses'],
    ['accessories', 'Jewellery', 'Earrings|Necklaces & pendants|Bracelets & anklets|Rings|Gold & silver coins'],
    ['caps', 'Caps', 'accessories:Caps & hats'],
  ]],
  ['kids', 'Toys, Games & Stationery', 'Toys, board games, pens and notebooks', 'blocks', [
    ['toys', 'Games & Play Toys', 'Dolls & playsets|Cars & garages|Remote control|Soft toys|Action figures|Baby & toddler toys|Art & dough|Blasters & outdoor play|Musical toys|learning:Building sets|learning:Board games|learning:Card games|learning:Jigsaw puzzles|learning:Puzzle cubes'],
    ['stem', 'STEM & Learning Toys', 'learning:Science & craft kits|learning:Magnetic tiles'],
    ['ride-ons', 'Ride-ons', 'Kids’ bikes|Balance bikes|Scooters|Tricycles|Ride-on cars & wagons|Helmets & pads'],
    ['writing', 'Pens', 'Fountain pens|Ball & gel pens|Ink & refills'],
    ['paper', 'Notebooks & Diaries', 'Notebooks|Diaries & planners|Printer paper|Sticky notes|Greeting cards'],
    ['art-supplies', 'Art & School Supplies', 'Paints|Colour pencils|Canvases|Sketchbooks|Craft kits|writing:Pencils|writing:Markers & highlighters|school:School bags|school:Water bottles|school:Pencil cases'],
    ['desk', 'Desk Organisers', 'Desk organisers|Desk mats|Calculators|Files & folders|Staplers & tape'],
  ]],
  ['sports-fitness', 'Sports & Outdoors', 'Fitness, cricket, cycling and camping', 'dumbbell', [
    ['fitness', 'Gym & Yoga', 'Yoga mats|Dumbbells & kettlebells|Bands & balls|Treadmills & cycles|Massage & recovery|Gym gloves & shakers|Home gyms|Skipping ropes|Sports nutrition|Knee supports'],
    ['sports', 'Sports', 'Cricket|Badminton|Tennis|Table tennis|Football|Basketball|Volleyball|Swimming|Hockey|Golf|Carrom & chess'],
    ['outdoor', 'Cycling & outdoors', 'Bicycles|Electric cycles|Electric scooters|Kick scooters|Cycling gear|Tents & camping|Kayaks & water sports|Hiking gear|Skateboards'],
    ['sportswear', 'Sportswear', 'Training tops|Shorts & tights|Tracksuits|Sports bras|Team jerseys|Socks'],
    ['footwear', 'Sports footwear', 'Running shoes|Walking shoes'],
  ]],
];

/** Addresses that were live before a category was split, merged or taken off the store, and where they open now. */
const MOVED: Record<string, string> = {
  learning: 'toys', school: 'art-supplies', 'oral-care': 'personal-care', 'cookware-lunch-boxes': 'kitchen-storage', 'accessories-scarves-stoles': 'fashion', 'accessories-ties-cufflinks': 'fashion',
  appliances: 'large-appliances', refrigerators: 'white-goods', 'laundry-machines': 'white-goods', 'air-conditioners': 'white-goods', 'kitchen-large': 'white-goods',
  'living-furniture': 'home-kitchen', 'bedroom-furniture': 'home-kitchen', 'dining-furniture': 'home-kitchen', 'office-furniture': 'home-kitchen', 'outdoor-furniture': 'home-kitchen',
};

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build() {
  const all: Node[] = [];
  const add = (id: string, name: string, level: Node['level'], parent: Node | null, blurb = '', icon = '', kind = id) => {
    const n: Node = { k: all.length + 1, id, name, level, parent, children: [], blurb, icon, kind };
    all.push(n);
    parent?.children.push(n);
    return n;
  };
  for (const [id, name, blurb, icon, categories] of DEPARTMENTS) {
    const d = add(id, name, 1, null, blurb, icon);
    for (const [cid, cname, subs] of categories) {
      const c = add(cid, cname, 2, d);
      for (const sub of subs.split('|')) {
        const [, kind = cid, name, shownAs = name] = /^(?:([a-z-]+):)?([^=]+)(?:=(.+))?$/.exec(sub)!;
        add(`${kind}-${slug(name!)}`, shownAs!, 3, c, '', '', kind);
      }
    }
  }
  const byId = new Map(all.map((n) => [n.id, n]));
  if (byId.size !== all.length) throw new Error('Two categories share an id');
  return { all, byId, departments: all.filter((n) => n.level === 1) };
}

export const TAXONOMY = build();

/** The place an id stands for, today's or an earlier one. */
export function placeAt(id: string): Node | undefined {
  const now = TAXONOMY.byId.get(id);
  if (now) return now;
  const old = Object.keys(MOVED).find((x) => id === x || id.startsWith(`${x}-`));
  return old ? TAXONOMY.byId.get(MOVED[old]!) : undefined;
}

/** Department first, then category, then the node itself. */
export function pathOf(n: Node): Node[] {
  return n.parent ? [...pathOf(n.parent), n] : [n];
}
