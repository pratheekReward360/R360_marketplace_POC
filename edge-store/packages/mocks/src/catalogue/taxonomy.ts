/**
 * The store's category structure: department → category → sub-category.
 * This list is the only place it is written down. The menu, the category browser, breadcrumbs, filters and search all read
 * it from the server, so adding a line here (or loading it from the merchandising system) is all it takes.
 *
 * Department and category ids are part of page addresses: never change one that is live.
 * Products that came from a department the store no longer has are placed by merge.ts.
 * A sub-category's id is its category's id plus its own name, e.g. "audio-headphones". One that moved to another category
 * keeps the id it had: the category then says which id its sub-categories start with.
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
}

type Category = [id: string, name: string, subs: string, startsWith?: string];
type Department = [id: string, name: string, blurb: string, icon: string, categories: Category[]];

const DEPARTMENTS: Department[] = [
  ['mobile', 'Mobile', 'Smartphones, tablets, power banks and holders', 'phone', [
    ['phones', 'Smartphones', 'Smartphones|Basic phones'],
    ['tablets', 'Tablets', 'Tablets', 'phones'],
    ['phone-accessories', 'Mobile accessories', 'Power banks|Phone holders|Chargers & cables|Cases & covers|Screen protectors', 'phones'],
  ]],
  ['electronics', 'Electronics', 'Laptops, audio, cameras and TVs', 'headphones', [
    ['computers', 'Laptops & computers', 'Laptops|Desktops|Monitors|Printers & scanners|Keyboards & mice|Storage & drives|Wi-Fi & networking|Computer parts|Webcams|Laptop accessories|Power strips'],
    ['audio', 'Audio', 'Headphones|Earbuds|Portable speakers|Soundbars|Home audio|Party speakers|Microphones|Turntables|Studio monitors|Audio interfaces|Microphone stands'],
    ['wearables', 'Wearables', 'Smartwatches|Running & sports watches|Fitness bands|Smart rings|Straps & chargers'],
    ['tv-gaming', 'TV & gaming', 'Televisions|Streaming devices|Projectors|Game consoles|Controllers & wheels|Gaming mice & keyboards|Gaming headsets|VR headsets|Video games|TV mounts & cables'],
    ['cameras', 'Cameras', 'Mirrorless & DSLR|Compact & vlogging|Instant cameras|Action & 360 cameras|Drones|Lenses|Tripods & gimbals|Memory cards|Camera bags|Dash cams'],
    ['smart-home', 'Smart home', 'Smart speakers|Smart displays|Security cameras|Video doorbells|Smart plugs & switches|Smart locks|Sensors'],
  ]],
  ['home-kitchen', 'Home & Kitchen', 'Cookware, furniture, lighting and décor', 'home', [
    ['cookware', 'Cookware & dining', 'Pots, pans & tawas|Pressure cookers|Bottles & flasks|Mugs & glasses|Dinner sets & bowls|Coffee & tea makers|Knives & kitchen tools|Bakeware|Kitchen storage|Lunch boxes'],
    ['decor', 'Lighting & décor', 'Lamps|Smart lighting|Ceiling lights|Candles & home fragrance|Vases & showpieces|Mirrors|Wall art & frames|Clocks|Plants & planters|Festive décor|Outdoor lights'],
    ['bed-bath', 'Bed, bath & linen', 'Bedsheets|Cushions & covers|Quilts & blankets|Pillows|Towels|Curtains|Rugs & mats|Table linen|Mattress protectors'],
    ['home-storage', 'Storage & cleaning', 'Wardrobe organisers|Boxes & baskets|Laundry|Mops & brushes|Bins|Shoe racks'],
    ['living-furniture', 'Living room furniture', 'Sofas|Recliners|Coffee tables|TV units|Bookshelves|Bean bags'],
    ['bedroom-furniture', 'Bedroom furniture', 'Beds|Mattresses|Wardrobes|Bedside tables|Dressing tables'],
    ['dining-furniture', 'Dining furniture', 'Dining sets|Dining chairs|Bar stools|Crockery units'],
    ['office-furniture', 'Home office furniture', 'Desks|Office chairs|Filing cabinets|Monitor stands'],
    ['outdoor-furniture', 'Balcony & garden furniture', 'Garden chairs|Swings|Balcony sets|Hammocks|Patio umbrellas'],
  ]],
  ['large-appliances', 'Appliances', 'Fridges, washing machines, ACs and air fryers', 'fridge', [
    ['appliances', 'Small appliances', 'Air fryers & ovens|Coffee machines|Mixers & blenders|Kettles & toasters|Electric cookers|Vacuum cleaners|Air purifiers|Water purifiers|Irons & steamers|Fans & heaters|Sewing machines|Pressure washers'],
    ['refrigerators', 'Refrigerators', 'Single door|Double door|Side by side|Mini fridges|Freezers'],
    ['laundry-machines', 'Washing machines', 'Front load|Top load|Semi-automatic|Washer dryers|Dryers'],
    ['air-conditioners', 'Air conditioners', 'Split AC|Window AC|Portable AC|Air coolers'],
    ['kitchen-large', 'Built-in kitchen', 'Chimneys|Hobs & cooktops|Dishwashers|Microwaves|Built-in ovens'],
  ]],
  ['travel-gear', 'Travel', 'Suitcases, backpacks and duffels', 'luggage', [
    ['luggage', 'Suitcases & luggage', 'Cabin suitcases|Check-in suitcases|Trunks|Luggage sets|Kids’ luggage|Garment bags|Bike touring bags'],
    ['backpacks', 'Backpacks & duffels', 'Everyday backpacks|Laptop backpacks|Travel backpacks & rucksacks|Duffels & weekenders|Gym bags'],
    ['accessories-travel', 'Travel accessories', 'Packing cubes & pouches|Passport & card holders|Neck pillows|Locks & scales|Luggage trackers|Power banks & adapters|Travel towels|Waist pouches|Umbrellas'],
  ]],
  ['beauty-wellness', 'Beauty & Personal Care', 'Fragrances, skincare, grooming and oral care', 'sparkles', [
    ['fragrance', 'Fragrance', 'Eau de parfum|Eau de toilette & cologne|Body mists|Perfume gift sets|Attars|Deodorants'],
    ['grooming', 'Hair & grooming', 'Hair dryers & stylers|Shavers & trimmers|Razors & shaving kits|Hair removal|Electric toothbrushes|Shampoo & conditioner|Hair oils|Hair colour'],
    ['skincare', 'Skincare', 'Serums & face oils|Moisturisers|Cleansers & toners|Sunscreen|Lip care|Face masks|Eye care|Body lotions'],
    ['makeup', 'Makeup', 'Lipstick|Foundation & face|Mascara, kajal & eyes|Nail polish|Brushes & tools|Makeup kits'],
    ['bath-body', 'Bath & body', 'Shower gels|Soaps|Bath salts|Body scrubs|Hand care|Gift hampers'],
    ['oral-care', 'Oral care', 'Toothpaste|Water flossers|Mouthwash|Toothbrush heads'],
    ['personal-care', 'Personal care', 'Weighing scales|Heating pads|Baby skincare|Wet wipes'],
  ]],
  ['fashion', 'Fashion Accessories', 'Watches, bags, sunglasses and jewellery', 'watch', [
    ['watches', 'Watches', 'Everyday watches|Chronographs|Automatic watches|Digital & sports watches|Watch straps|Watch boxes'],
    ['bags', 'Bags & wallets', 'Handbags & satchels|Totes|Crossbody & sling bags|Work & laptop bags|Wallets|Clutches|Potlis'],
    ['accessories', 'Jewellery & accessories', 'Sunglasses|Earrings|Necklaces & pendants|Bracelets & anklets|Rings|Gold & silver coins|Belts|Caps & hats|Scarves & stoles|Ties & cufflinks'],
  ]],
  ['kids', 'Toys, Games & Stationery', 'Toys, board games, pens and notebooks', 'blocks', [
    ['toys', 'Toys', 'Dolls & playsets|Cars & garages|Remote control|Soft toys|Action figures|Baby & toddler toys|Art & dough|Blasters & outdoor play|Musical toys'],
    ['learning', 'Games, puzzles & building', 'Building sets|Board games|Card games|Jigsaw puzzles|Puzzle cubes|Science & craft kits|Magnetic tiles'],
    ['ride-ons', 'Ride-ons', 'Kids’ bikes|Balance bikes|Scooters|Tricycles|Ride-on cars & wagons|Helmets & pads'],
    ['school', 'School', 'School bags|Lunch boxes|Water bottles|Pencil cases|Study tables'],
    ['writing', 'Pens & writing', 'Fountain pens|Ball & gel pens|Pencils|Markers & highlighters|Ink & refills'],
    ['paper', 'Notebooks & paper', 'Notebooks|Diaries & planners|Printer paper|Sticky notes|Greeting cards'],
    ['desk', 'Desk', 'Desk organisers|Desk mats|Calculators|Files & folders|Staplers & tape'],
    ['art-supplies', 'Art supplies', 'Paints|Colour pencils|Canvases|Sketchbooks|Craft kits'],
  ]],
  ['sports-fitness', 'Sports & Outdoors', 'Fitness, cricket, cycling and camping', 'dumbbell', [
    ['fitness', 'Fitness', 'Yoga mats|Dumbbells & kettlebells|Bands & balls|Treadmills & cycles|Massage & recovery|Gym gloves & shakers|Home gyms|Skipping ropes|Sports nutrition|Knee supports'],
    ['sports', 'Sports', 'Cricket|Badminton|Tennis|Table tennis|Football|Basketball|Volleyball|Swimming|Hockey|Golf|Carrom & chess'],
    ['outdoor', 'Cycling & outdoors', 'Bicycles|Electric cycles|Electric scooters|Kick scooters|Cycling gear|Tents & camping|Kayaks & water sports|Hiking gear|Skateboards'],
    ['sportswear', 'Sportswear', 'Training tops|Shorts & tights|Tracksuits|Sports bras|Team jerseys|Socks'],
    ['footwear', 'Sports footwear', 'Running shoes|Walking shoes'],
  ]],
];

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build() {
  const all: Node[] = [];
  const add = (id: string, name: string, level: Node['level'], parent: Node | null, blurb = '', icon = '') => {
    const n: Node = { k: all.length + 1, id, name, level, parent, children: [], blurb, icon };
    all.push(n);
    parent?.children.push(n);
    return n;
  };
  for (const [id, name, blurb, icon, categories] of DEPARTMENTS) {
    const d = add(id, name, 1, null, blurb, icon);
    for (const [cid, cname, subs, startsWith = cid] of categories) {
      const c = add(cid, cname, 2, d);
      for (const s of subs.split('|')) add(`${startsWith}-${slug(s)}`, s, 3, c);
    }
  }
  const byId = new Map(all.map((n) => [n.id, n]));
  if (byId.size !== all.length) throw new Error('Two categories share an id');
  return { all, byId, departments: all.filter((n) => n.level === 1) };
}

export const TAXONOMY = build();

/** Department first, then category, then the node itself. */
export function pathOf(n: Node): Node[] {
  return n.parent ? [...pathOf(n.parent), n] : [n];
}
