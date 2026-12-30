# Department design

> **30 December 2026:** the store now has eight departments: Electronics & Mobiles, Home & Kitchen, Appliances, Travel, Beauty & Personal Care, Fashion Accessories, Toys, Games & Stationery, and Sports & Outdoors. `catalogue/taxonomy.ts` lists them, and `catalogue/merge.ts` says where products from the old departments went and which are no longer shown. The tables below still name the earlier nineteen.

How each kind of product is shown, so food, furniture, fashion and books are not all sold the same way. Written 27 December 2026 from the code, the 501 products now in the store, and the shop pages listed at the end. The dev server was not running, so the current pages were read in code, not seen on screen.

**The decision in one line:** one card, one list page, one product page. Seven presentation types change only what the member reads and filters by. Points and cash stay the largest text everywhere.

## 1. The shared system

### The seven types

| Type | The shopper decides first on | Used for |
|---|---|---|
| **Worn** | Look, then my size | Clothing, shoes, watches, bags, jewellery, sportswear, riding gear |
| **Compared** | Two or three numbers | Phones, TVs, appliances, tools with motors, cameras, cycles, instruments |
| **Sized** | Will it fit, then material | Furniture, linen, lighting, suitcases, storage |
| **Used up** | Which kind, then how much is in the pack | Food, beauty, supplements, pet food, nappies |
| **By age** | The child's age | Toys, puzzles, ride-ons, school, baby |
| **Read** | Title and author | Books |
| **For a job** | Does it do or fit this | Cookware, stationery, hand tools, sports kit, car accessories, pet gear |

### Departments to types

| Department | Main type | Exceptions |
|---|---|---|
| Electronics | Compared | Cases, screen protectors, holders, camera bags, straps: For a job |
| Home & kitchen | Sized | Appliances: Compared. Cookware: For a job |
| Fashion | Worn | None |
| Beauty & wellness | Used up | Hair dryers, shavers, hair removal, electric toothbrushes: Compared |
| Travel gear | Sized | Travel accessories: For a job |
| Kids | By age | None |
| Sports & fitness | For a job | Outdoor rides, treadmills: Compared. Sportswear: Worn |
| Large appliances | Compared | None |
| Furniture | Sized | None |
| Grocery & gourmet | Used up | None |
| Health | Used up | Monitors, water flossers: Compared. Support & mobility: For a job |
| Baby | By age | Nappies & care: Used up |
| Books | Read | None |
| Stationery & office | For a job | None |
| Garden & outdoors | For a job | Outdoor living: Sized |
| Tools & home improvement | For a job | Power tools: Compared |
| Car & bike | For a job | Motorbike: Worn. Dash cams, tyre inflators, washers, car vacuums: Compared |
| Pet supplies | For a job | Food, treats, litter: Used up |
| Musical instruments | Compared | None |

Section 5 gives the type and labels for all 80 categories.

### Where it lives

One new file, `packages/mocks/src/catalogue/presentation.ts`, read by the server only:

- `CATEGORY[id] = { type, card: [label, label], filters: [label, ...] }`, copied from section 5.
- `LEAF[id]`: the same shape, for the sub-category exceptions.
- `ALIAS` and `BANDS`: section 5.

Lookup order: sub-category, then category, then "For a job" with today's automatic filters. The API gains three small fields: `ProductSummary.fact` (text or null), `Product.keyFacts` (up to 4 label and value pairs), and `type` on the product and on the list's `facets`. No screen component holds a list of categories.

## 2. What each type does

### The card, same for all types

Order: photo, brand, name (2 lines), **fact line (new)**, price.

- **Style:** `t-micro` (12/16), `text-ink-2`, one line, 4 px under the name. No icon, chip, label or tint. The cash figure stays at 18 px bold.
- **Content:** the values of the two card labels in section 5, joined by " · ". Example: "55 inch · OLED".
- **Length:** 26 letters at most, because a phone card has about 145 px for text. If both do not fit, show the first. If the first does not fit, show the second. Never cut a value in half.
- **No repeats:** skip a value already in the product name. If nothing is left, use the first filter fact that fits.
- **Alignment:** keep the 16 px line on every card in lists and rails, even when empty, so prices line up. Add the same line to `ProductCardSkeleton`.
- **Name:** drop the brand from the start of the name on cards, because it is already printed above. Keep the full name if fewer than 8 letters would be left, and always keep it on the product page, in the cart and for screen readers.

### By type

Columns are for the list page. With the 256 px filter rail, the product area is about 664 px wide at 1024 and 944 px at 1440.

| Type | Columns 390 / 1024 / 1440 | Card at 1440 | Key facts sit | First section under the buy box | Compare |
|---|---|---|---|---|---|
| Worn | 2 / 3 / 3 | 301 px | After the size picker | About | No |
| Compared | 2 / 3 / 3 | 301 px | Under the price | Specifications | Yes |
| Sized | 2 / 3 / 3 | 301 px | Under the price | Specifications | Yes |
| Used up | 2 / 3 / 4 | 221 px | Under the price | About | No |
| By age | 2 / 3 / 3 | 301 px | Under the price | About | No |
| Read | 2 / 3 / 4 | 221 px | Under the price | About | No |
| For a job | 2 / 3 / 4 | 221 px | Under the price | Specifications | Yes |

- Four columns start at 1280 (`xl:grid-cols-4`). Below that the grid stays as it is today.
- "Compare: No" removes the chip and link from that type. The compare page itself does not change. A mixed list (search, all products, a department) uses 3 columns and keeps Compare.
- **Read only:** the small line above the title shows the author, not the publisher. The publisher goes in the specifications.
- **Worn only:** the plus button already opens the product to choose a size. Keep it.

### Photos

Every frame stays square on the soft field. Good shops use tall frames for clothes and covers, but our photo tool saves squares, and one frame keeps mixed shelves, the cart and the photo transition tidy. The gain is in how much of the square the product fills.

| Product shape (long side ÷ short side) | Fill of the square | Helps |
|---|---|---|
| Under 1.4 | 72%, as now | Pans, boxes, toys, jars |
| 1.4 or more | 86% | Books, bottles, fridges, guitars, sofas, suitcases, full-length clothes |

This is one rule in `scripts/photo-square.mjs` (`onGround` share) for photos on white. At 1.4 the product still clears the heart button. By type:

| Type | First photo | Second photo |
|---|---|---|
| Worn | Product alone, or worn, with head and feet inside the square. Same choice across a sub-category | Worn, or the back or sole |
| Compared | Front view. Screens switched on only if that is the brand's own photo | Side, back or ports |
| Sized | Whole piece, straight or three-quarter view, nothing cut | In a room, which shows scale |
| Used up | Front of pack, label readable | Contents, texture, or back of pack |
| By age | Toy out of the box | In play, or the box |
| Read | Flat front cover, whole, no 3D mock-up | Back cover or an inside page |
| For a job | Item alone | In use, or what is in the set |

Portrait photos that are not on plain ground are centre-cropped by the tool, which can cut heads and feet. Look for this on the contact sheet and choose another photo.

### Filters

Order on the web rail and in the phone sheet, for every type:

1. Fits my balance
2. Full price in points
3. **First two facts** from section 5
4. Brand (for books: Author, then Publisher)
5. The remaining facts, five facts in all
6. Availability
7. Delivery

Today facts come last, under Delivery, and are chosen by how many products carry them. Use the order in section 5 instead, and keep today's guard: a fact shows only when at least 30% of the products (and at least 8) share it and two or more values have two or more products. Sort values that start with a number from low to high, others by count.

**Phone chip bar:** after "Fits my balance", show up to four values of the first fact, then up to four brands. Today it shows six brands. Move Compare to the end, and only for types that have it.

### Product page key facts

A new block, `KeyFacts`, inside `product-page.tsx`:

- **What:** the card labels, then the filter labels, first four that this product has. No repeats, and leave out anything already shown by the size picker or the warranty row. Fewer than two facts: no block.
- **Layout:** 2 by 2 on phone and web, with a hairline above, `gap-x-6 gap-y-4`, 20 px above and below. Label `t-micro text-ink-3`, value `t-body-s font-semibold text-ink`, two lines at most. No box, tint or icons.
- **Place:** under the price block, so the price still comes first on a phone. For Worn, after the size picker, because size is the choice to make.
- **Full table:** the Specifications section keeps every fact.

| Type | Example of the four facts |
|---|---|
| Worn | Material, Fit, Sleeve, Colour (size is in the picker) |
| Compared | Capacity, Energy rating, Compressor, Colour |
| Sized | Seats, Material, Colour, Dimensions |
| Used up | Flavour, Pack size, Roast, Food type |
| By age | Ages, Pieces, Players, Theme |
| Read | Format, Pages, Language (author is above the title) |
| For a job | Capacity, Material, Works on, Pieces |

**Sized products must always show Dimensions.** If it is not in the first four, it replaces the fourth. In the same way, food and supplements must show Food type when the source gives it.

## 3. The department front

`/store/c/<department>` opens as a front, not a list. It uses real categories, brands, products and prices.

### When it shows

- **Front:** the address has no filters, search, sort, collection or `sub`.
- **List:** anything else, or `?all=1`. "See all" links use `?all=1`. Every filter or sort change also sets `all=1`, so clearing the filters never throws the member back to the front.
- **Small departments:** with only one category shown, or fewer than 60 products, skip the front and open the list as today.
- **Back from the list:** `?all=1` goes back to the front.

### Order and sizes

Web content is 1240 px wide at 1440. Phone content is 358 px wide at 390.

| # | Section | Web 1440 | Phone 390 | Existing part | Data |
|---|---|---|---|---|---|
| 1 | Page header: "Shop fashion", number of products | As now | As now, with search | `PageHeader` | `count` |
| 2 | **Categories** | 5 or more: 6 columns, 190 px square photo, name below. 2 to 4: that many columns, 132 px high, photo left, name and count right | One scrolling row, 108 px tiles | Store-home category tile, `Thumb` | `getCategory.children` |
| 3 | **Banner and points column** | Banner 828 x 340 beside two points tiles, 392 x 160 each, 20 px gap | Banner 300 high, then two points tiles side by side, 148 high | `StoreBanners` with a `compact` height; `PointsShops` tile | Top product of the first 3 categories; `pointRanges` |
| 4 | **Covered by your points** | Rail, 5 cards | Rail, 2 cards and a peek | `AffordableShelf` with a new `category` value | `listProducts`, `maxPoints` = balance |
| 5 | **Shop by one fact** | One row of 44 px chips with counts | Scrolling row, 44 px chips | `Chip` as links | First fact of the named category |
| 6 | **Aisles 1 and 2** | 300 px banner column, sub-category chips, rail of 4. Sides swap | Banner 208 high, chips, rail of 2 | `Aisle` | First 8 products of each category |
| 7 | **Brands** | Wrapped 44 px chips, up to 12 | Same | Brand chips from `category-browser.tsx` | `getCategory.brands` |
| 8 | **Aisles 3 and 4** | As 6 | As 6 | `Aisle` | As 6 |
| 9 | **All fashion** | 12 cards, 4 columns, 295 px each, no filter rail | 8 cards, 2 columns | `StoreProductCard`, `Button` "See all 143 products" | `listProducts` |
| 10 | Recently viewed | Rail | Rail | `RecentlyViewed` | This device |

Details:

- **Banner words** come from data: "Shop " plus the category name in the usual italic style, the first product's name and points price, and a "Shop now" button. No written claims to check for 19 departments.
- **Points tiles:** "Under 5,000" and "Under 15,000" by default. Large appliances and Furniture use "Under 50,000" and "50,000 and above". Show a tile only when it holds 5 or more products.
- **Tones:** burgundy, lavender, blush and pink from `showcase.tsx`, never two the same in a row.
- **Hide, never pad:** a rail with fewer than 5 products, a brand row with fewer than 4 brands, or a fact with fewer than 3 values does not show. Categories beyond the fourth are reached from section 2.
- **No repeats:** a product appears once in sections 3 to 9. Use the same "owner" method as `store-home.tsx`.
- **Spacing:** 32 px between sections on phone, 48 px on web.
- **One request:** add `store.getDepartment`, answered like `home()` and cached, instead of eight calls from the browser. Section 4 is asked for separately because it depends on the balance.

### Section 5: which fact

Links go to `/store/c/<department>?sub=<category>&specs=<label>:<value>`.

| Department | Title | Category and label |
|---|---|---|
| Electronics | Headphones and speakers by type | `audio`, Type |
| Home & kitchen | Cookware by material | `cookware`, Material |
| Fashion | Shoes by use | `footwear`, Use |
| Beauty & wellness | Skincare by skin type | `skincare`, Skin type |
| Travel gear | Suitcases by size | `luggage`, Luggage size |
| Kids | Toys by age | `toys`, Ages |
| Sports & fitness | Cycles by wheel size | `outdoor`, Wheel size |
| Large appliances | Fridges by capacity | `refrigerators`, Capacity |
| Furniture | Living room by material | `living-furniture`, Material |
| Grocery & gourmet | Coffee and tea by flavour | `tea-coffee`, Flavour |
| Health | Supplements by format | `supplements`, Format |
| Baby | Strollers and seats by age | `baby-travel`, Ages |
| Books | Children's books by age | `childrens-books`, Ages |
| Stationery & office | Notebooks by paper size | `paper`, Paper size |
| Garden & outdoors | Gardening by material | `gardening`, Material |
| Tools & home improvement | Power tools by power source | `power-tools`, Power source |
| Car & bike | Riding gear by size | `motorbike`, Size |
| Pet supplies | Dog gear by breed size | `dogs`, Breed size |
| Musical instruments | Guitars by size | `guitars`, Size |

## 4. What to do first, and what not to do

### Ranked by value

Effort: **S** is one or two files, **M** is three to six files with an API field, **L** is a new page state with web and phone checks.

| Rank | Change | Why | Effort |
|---|---|---|---|
| 1 | Shelf builders use the labels and value forms in section 5 | Nothing else works without it. Of 19 battery values in audio today, 17 are different, so there is no battery filter | S, now |
| 2 | Fact line on the card, brand dropped from the name | Every list and rail tells products apart | M |
| 3 | Filter order, fixed fact order, number bands | Facts are at the bottom today and number facts never become filters | M |
| 4 | Department front | Turns 19 plain lists into shops | L |
| 5 | Size as a filter for Worn | The first question for shoes and clothes. Sizes are not in the filter table today | S |
| 6 | Key facts on the product page | The deciding facts are far below the buy buttons today | S |
| 7 | 86% fill for tall and wide products | Books, fridges and guitars look small. Photos must be made again | S |
| 8 | Four columns at 1440 for Used up, Read and For a job | More choice in view for low-price shelves | S |
| 9 | Author line, and no publisher in front of book titles | See the warning below | S |
| 10 | Points per 100 g or 100 ml on the product page | Useful for food, worked out from facts we hold. Only when Pack size is a plain weight or volume | S, later |

**Books warning:** `stock-shelf.mjs` puts the brand in front of every name that does not start with it. A book would be named with its publisher first. Switch this off for the four book categories before stocking them.

### Do not

- Design 19 separate pages, or put category names inside components.
- Show ratings, review counts, "bestseller", "sold today", sellers, struck-out prices or stock countdowns. Many shops we studied do. We hold none of these facts.
- Promise that a size is in stock. The sizes in the demo are all marked available and are sample data.
- Add delivery days to the card. The figure is a department-level sample.
- Use skin or health "concerns" as filters. They are claims. Use Skin type, which is printed on the pack.
- Show Energy rating as star icons. It will read as a customer score. Write "3 star BEE".
- Use a red or green food mark. Green means done in this app. Write "Veg" or "Non-veg".
- Add dots, swatches or more buttons to the card. We rarely hold colour choices, and the price needs the space.
- Change the frame shape by department, or put grey boxes inside white cards.
- Add an introduction paragraph above the products.
- Show an empty label such as "Not rated" or "See label". Leave the fact out.

## 5. Labels for shelf builders

### Rules

1. Use the exact label below: same spelling, same capitals. One fact in one label. "OLED, 6.3 inch, 120 Hz" is three facts.
2. Give the card labels first, then the filter labels, then others. Eight at most. If the source page does not give a fact, leave it out. Never guess.
3. Use the listed words for values. A filter needs the same word on many products.
4. Put a longer explanation in the highlights, not in the value. Values over 40 letters never become filters.
5. Never use "|" in a label or value, or ":" in a label. The filter address uses them.
6. Sizes a member chooses (S, M, L, UK 8) go in `sizes`, not in a spec.
7. Always add Colour, and Warranty when the source gives it. They are not repeated below.
8. `Type` must say more than the sub-category does. For Headphones: Over-ear, On-ear. Not "Headphones".

### By category

"Card" is the fact line, in order. "Filters" follow points and brand, in order. Leaf rows (marked with an arrow) replace the category row for those sub-categories.

| Category | Type | Card | Filters, in order |
|---|---|---|---|
| **Electronics** | | | |
| `phones` | Compared | Storage, Screen size | Storage, Memory, Screen size, Battery, Network |
| → cases, protectors, holders | For a job | Fits, Material | Fits, Material, Colour |
| → chargers, power banks | Compared | Capacity, Power | Capacity, Power, Connector |
| `computers` | Compared | Memory, Storage | Processor, Memory, Storage, Screen size, Weight |
| → monitors | Compared | Screen size, Resolution | Screen size, Resolution, Refresh rate, Panel |
| → printers | Compared | Functions, Print type | Functions, Print type, Connection |
| → keyboards, webcams, Wi-Fi, accessories, parts | Compared | Type, Connection | Type, Connection, Works with |
| → storage | Compared | Capacity, Type | Capacity, Type, Speed, Connector |
| `audio` | Compared | Type, Battery life | Type, Connection, Noise cancelling, Battery life, Water resistance |
| `wearables` | Compared | Case size, Battery life | Case size, Works with, Battery life, GPS, Water resistance |
| `tv-gaming` | Compared | Works with, Connection | Works with, Connection, Type, Storage |
| → televisions, projectors | Compared | Screen size, Panel | Screen size, Panel, Resolution, Refresh rate, Smart TV |
| → video games | By age | Works with, Ages | Works with, Genre, Ages, Players |
| `cameras` | Compared | Sensor, Video | Sensor, Mount, Video, Stabiliser, Weight |
| → lenses | Compared | Mount, Focal length | Mount, Focal length, Aperture |
| → memory cards | Compared | Capacity, Speed | Capacity, Speed, Type |
| → tripods, bags | For a job | Material, Weight | Type, Material, Max load, Weight |
| `smart-home` | Compared | Type, Connection | Type, Works with, Connection, Power source, Resolution |
| **Home & kitchen** | | | |
| `appliances` | Compared | Capacity, Power | Type, Capacity, Power, Programmes, Colour |
| `cookware` | For a job | Capacity, Material | Material, Capacity, Works on, Pieces, Care |
| `decor` | Sized | Material, Dimensions | Type, Material, Colour, Power source |
| → candles | Used up | Scent, Burn time | Scent, Burn time, Pack size |
| → plants | Sized | Light, Water | Light, Water, Plant height, Pot |
| `bed-bath` | Sized | Size, Material | Size, Material, Thread count, Pieces, Colour |
| `home-storage` | Sized | Dimensions, Material | Type, Material, Capacity, Tiers |
| **Fashion** | | | |
| `watches` | Worn | Movement, Case size | For, Movement, Case size, Strap, Water resistance |
| `footwear` | Worn | For, Use | Size, For, Use, Upper, Closure |
| `bags` | Worn | Material, Fits | Style, Material, For, Closure, Colour |
| `accessories` | Worn | Material, Finish | For, Material, Style, Finish, Stone |
| → sunglasses | Worn | Shape, Lens | For, Shape, Frame, Lens |
| → gold and silver coins | Worn | Weight, Purity | Weight, Purity, Material |
| `mens-clothing` | Worn | Material, Fit | Size, Fit, Material, Sleeve, Colour |
| `womens-clothing` | Worn | Material, Fit | Size, Material, Fit, Length, Colour |
| `kids-clothing` | Worn | For, Material | Size, For, Material, Colour |
| **Beauty & wellness** | | | |
| `fragrance` | Used up | Type, Pack size | For, Type, Scent family, Pack size |
| `grooming` | Compared | Use, Battery life | For, Use, Power source, Battery life, Wet and dry |
| → shampoo, hair oils, hair colour, razors | Used up | Hair type, Pack size | Hair type, Format, Key ingredient, Pack size |
| `skincare` | Used up | Skin type, Pack size | Skin type, Format, Key ingredient, Fragrance, Pack size |
| → sunscreen | Used up | SPF, Pack size | SPF, Skin type, Format, Pack size |
| `makeup` | Used up | Finish, Shade | Format, Finish, Shade family, Coverage |
| `bath-body` | Used up | Scent, Pack size | Format, Scent, Skin type, Pack size |
| **Travel gear** | | | |
| `luggage` | Sized | Capacity, Weight | Luggage size, Shell, Capacity, Wheels, Lock |
| `backpacks` | Sized | Capacity, Fits | Capacity, Fits, Use, Material |
| `accessories-travel` | For a job | Material, Pieces | Type, Material, Pieces, Colour |
| **Kids** | | | |
| `toys` | By age | Ages, Pieces | Ages, Type, Character, Material, Power source |
| `learning` | By age | Ages, Pieces | Ages, Players, Pieces, Theme, Material |
| `ride-ons` | By age | Ages, Wheel size | Ages, Wheel size, Wheels, Frame, Brakes |
| `school` | By age | Ages, Capacity | Ages, Capacity, Material, Theme |
| **Sports & fitness** | | | |
| `fitness` | For a job | Weight, Material | Type, Weight, Material, Thickness, Level |
| → treadmills and cycles, home gyms | Compared | Type, Max user weight | Type, Max user weight, Power, Folding |
| `sports` | For a job | Size, Material | Size, Level, Material, Weight, For |
| `outdoor` | Compared | Wheel size, Gears | Wheel size, For, Frame, Gears, Brakes |
| → electric cycles and scooters | Compared | Range, Top speed | Range, Top speed, Folding, Max user weight |
| → tents, hiking, kayaks | For a job | Sleeps, Weight | Sleeps, Weight, Material, Season |
| `sportswear` | Worn | For, Material | Size, For, Material, Fit, Use |
| **Large appliances** | | | |
| `refrigerators` | Compared | Capacity, Energy rating | Capacity, Energy rating, Compressor, Colour |
| `laundry-machines` | Compared | Capacity, Energy rating | Capacity, Energy rating, Spin speed, Programmes |
| `air-conditioners` | Compared | Cooling capacity, Energy rating | Cooling capacity, Energy rating, Compressor, Coil |
| → air coolers | Compared | Capacity, Power | Capacity, Power, Type |
| `kitchen-large` | Compared | Capacity, Type | Type, Capacity, Power, Colour |
| → chimneys | Compared | Width, Suction | Width, Suction, Type, Filter |
| → hobs | Compared | Burners, Type | Burners, Type, Width, Material |
| → dishwashers | Compared | Place settings, Energy rating | Place settings, Type, Programmes |
| **Furniture** | | | |
| `living-furniture` | Sized | Seats, Material | Seats, Material, Colour, Assembly |
| → tables | Sized | Dimensions, Material | Material, Colour, Tiers, Assembly |
| → TV units, bookshelves | Sized | Dimensions, Material | Material, Colour, Shelves, Assembly |
| `bedroom-furniture` | Sized | Size, Material | Size, Material, Storage type, Colour, Assembly |
| → mattresses | Sized | Size, Firmness | Size, Firmness, Thickness, Material |
| `dining-furniture` | Sized | Seats, Material | Seats, Material, Shape, Colour |
| `office-furniture` | Sized | Dimensions, Material | Material, Adjustable, Colour, Assembly |
| `outdoor-furniture` | Sized | Seats, Material | Seats, Material, Folding, Max user weight |
| **Grocery & gourmet** | | | |
| `tea-coffee` | Used up | Flavour, Pack size | Flavour, Roast, Format, Caffeine, Pack size |
| `snacks` | Used up | Flavour, Pack size | Food type, Flavour, Pack size, Pieces |
| `dry-fruits` | Used up | Format, Pack size | Format, Pack size, Origin, Grade |
| `pantry` | Used up | Type, Pack size | Type, Food type, Organic, Pack size |
| `gourmet` | Used up | Pieces, Pack size | Food type, Type, Pieces, Pack size |
| **Health** | | | |
| `supplements` | Used up | Flavour, Pack size | Format, Flavour, Food type, For, Pack size |
| `health-monitors` | Compared | Type, Power source | Type, Power source, Connection, Readings stored |
| `mobility` | For a job | Size, Material | Size, Worn on, Material, Max user weight |
| `oral-care` | Used up | Flavour, Pack size | Flavour, Format, Fluoride, For, Pack size |
| → water flossers | Compared | Capacity, Battery life | Capacity, Battery life, Programmes |
| **Baby** | | | |
| `baby-travel` | By age | Ages, Weight | Ages, Max child weight, Weight, Folding |
| `baby-feeding` | By age | Ages, Capacity | Ages, Capacity, Material, Pieces |
| `nursery` | By age | Ages, Dimensions | Ages, Material, Size, Power source |
| `baby-care` | Used up | Pack size, Fragrance | Format, Fragrance, Pack size, Ages |
| → nappies | Used up | Baby weight, Pack size | Baby weight, Format, Pack size |
| **Books** | | | |
| `fiction` | Read | Format, Pages | Author, Format, Language, Pages |
| `non-fiction` | Read | Format, Pages | Author, Format, Language, Pages |
| `childrens-books` | Read | Ages, Format | Ages, Format, Author, Language |
| `study-books` | Read | Class or exam, Edition | Class or exam, Subject, Language, Format |
| **Stationery & office** | | | |
| `writing` | For a job | Tip size, Ink colour | Tip size, Ink colour, Refillable, Material, Pieces |
| `paper` | For a job | Paper size, Ruling | Paper size, Ruling, Pages, Cover |
| `desk` | For a job | Material, Pieces | Type, Material, Colour, Pieces |
| `art-supplies` | For a job | Pieces, Type | Type, Pieces, Paper size, Level |
| **Garden & outdoors** | | | |
| `gardening` | For a job | Size, Material | Type, Material, Size, Pieces |
| → seeds, soil and fertiliser | Used up | Type, Pack size | Type, Sowing season, Organic, Pack size |
| `outdoor-living` | Sized | Material, Dimensions | Type, Material, Power source, Fuel |
| **Tools & home improvement** | | | |
| `power-tools` | Compared | Power, Power source | Power source, Power, Voltage, Chuck size, Pieces |
| `hand-tools` | For a job | Size, Pieces | Type, Size, Pieces, Material |
| → ladders | For a job | Steps, Max load | Steps, Max load, Material |
| `fittings` | For a job | Material, Finish | Type, Material, Finish, Colour |
| → paint | Used up | Finish, Pack size | Finish, Use, Pack size, Coverage |
| **Car & bike** | | | |
| `car-accessories` | For a job | Fits, Material | Type, Fits, Material, Colour |
| → dash cams | Compared | Resolution, Channels | Resolution, Channels, Connection, Screen size |
| → tyre inflators | Compared | Max pressure, Power source | Max pressure, Power source, Weight |
| `car-care` | For a job | Use, Pack size | Use, Format, Pack size, Pieces |
| → washers, vacuum cleaners | Compared | Power, Power source | Power, Power source, Capacity, Weight |
| `motorbike` | Worn | Type, Material | Size, Type, Material, Certification, Colour |
| **Pet supplies** | | | |
| `dogs` | For a job | Breed size, Material | Breed size, Size, Material, Colour |
| → dog food, treats | Used up | Life stage, Pack size | Life stage, Breed size, Flavour, Food type, Pack size |
| `cats` | For a job | Size, Material | Type, Size, Material, Colour |
| → cat food, litter | Used up | Life stage, Pack size | Life stage, Flavour, Food type, Pack size |
| `other-pets` | For a job | Capacity, Material | Type, Capacity, Material, Suitable for |
| → fish food, bird food | Used up | Suitable for, Pack size | Suitable for, Format, Pack size |
| **Musical instruments** | | | |
| `guitars` | Compared | Size, Top wood | Size, Body shape, Top wood, Strings, Pickup |
| `keyboards` | Compared | Keys, Key action | Keys, Key action, Power source, Connection |
| `percussion` | Compared | Pieces, Material | Type, Pieces, Material, Size |
| `studio` | Compared | Type, Connection | Type, Connection, Channels, Power |

Also give, when the source has them: **Dimensions** for every Sized product, **Assembly** for furniture, **Food type** for all food and supplements, **Shelf life** for food, **Notes** for fragrance, **Care** for clothes and linen, **In the box** for Compared, **Author**, **Publisher**, **Published** and **ISBN** for books.

For books, `brand` is the publisher and `Author` is a spec. Publishers then work in the brand list like any other brand.

### How to write values

| Label | Write it like this |
|---|---|
| Ages | "3 years and up", "0 to 6 months", "3 to 5 years" |
| Assembly | Needed, Not needed |
| Battery life | "30 hours", "7 days", or "90 minutes" for things that run for less than a few hours. The number only, without "up to". Battery in mAh is a different label: "5000 mAh" |
| Breed size | Small, Medium, Large, All |
| Capacity | "653 L", "750 ml", "8 kg", "10000 mAh". L from 1 litre up |
| Colour | One plain word first: Black, Blue. The brand's colour name goes in the product name |
| Connection | Bluetooth, Wi-Fi, USB-C, Wired |
| Cooling capacity | "1.5 ton" |
| Dimensions | "W 200 x D 90 x H 80 cm", or "120 x 60 cm" for flat things. Always cm |
| Energy rating | "3 star BEE" |
| Fit | Slim, Regular, Relaxed, Oversized |
| Food type | Veg, Non-veg, Vegan, Contains egg |
| For | Men, Women, Unisex, Boys, Girls, Everyone |
| Format (books) | Paperback, Hardcover, Board book, Box set |
| Format (things used up) | Cream, Gel, Liquid, Powder, Capsules, Tablets, Gummies, Whole, Ground, Bags, Pods |
| Life stage | Puppy, Kitten, Adult, Senior, All |
| Luggage size | Cabin, Medium, Large, Set |
| Material | Main material only: Cotton, Leather, Stainless steel, Solid wood, Engineered wood |
| Pack size | "250 g", "1 kg", "100 ml", "60 capsules", "25 tea bags". Total for the pack |
| Pages, Pieces, Keys, Seats, Steps | The number with its word: "304 pages", "61 keys", "3 seats" |
| Power | "1200 W" |
| Power source | Mains, Rechargeable, Battery, Cordless, Solar, Manual |
| Roast | Light, Medium, Medium dark, Dark |
| Screen size, Wheel size | "55 inch" |
| Size (beds and linen) | Single, Double, Queen, King. Measurements go in Dimensions |
| Skin type | All, Dry, Oily, Combination, Sensitive. One word, the first the brand names |
| Water resistance | "IPX4", "50 m". Leave it out if the brand gives none |
| Weight | "1.2 kg", "192 g". The product's weight, not the pack's |
| Works on | Gas, Induction, All hobs |
| Yes or no facts | Yes. Leave the fact out if the answer is no |

### Number bands

An exact number is shown on the card and page. For the filter, the loader (`load` in `db.ts`) stores the band. Builders write only the exact number.

| Label | Bands |
|---|---|
| Screen size, TVs | Up to 32, 33 to 43, 44 to 55, 56 to 65, over 65 inch |
| Screen size, laptops and monitors | Up to 14, 14.1 to 16, 16.1 to 24, 24.1 to 27, over 27 inch |
| Capacity, fridges | Under 200, 200 to 299, 300 to 499, 500 L and above |
| Capacity, washing machines | Up to 7, 7.1 to 8, 8.1 to 9, over 9 kg |
| Capacity, bags | Under 20, 20 to 34, 35 to 59, 60 L and above |
| Capacity, kitchen | Under 1, 1 to 2.9, 3 to 5.9, 6 L and above |
| Battery life | Under 10, 10 to 24, over 24 hours; or up to 2, 3 to 7, over 7 days. Grooming: up to 60, 61 to 120, over 120 minutes |
| Pack size | Under 100, 100 to 249, 250 to 499, 500 to 999 g, 1 kg and above. Same for ml |
| Case size | Under 36, 36 to 40, 41 to 44, over 44 mm |
| Ages | Under 1, 1 to 2, 3 to 4, 5 to 7, 8 to 11, 12 and up. Uses the starting age |
| Pages | Under 200, 200 to 399, 400 and above |
| Power | Under 500, 500 to 999, 1000 to 1999, 2000 W and above |

A number label with no band here is filtered by its exact value, which is right for Storage, Memory, Seats and Cooling capacity.

**Size as a filter:** for Worn products the loader writes one "Size" row for each option in `sizes`. Builders do nothing extra.

### Old labels to rename

The 501 products already in the store use some other labels. Rename them once when they load, with `ALIAS`:

| Where | From | To |
|---|---|---|
| Audio, wearables, grooming | Battery | Battery life |
| Fragrance, skincare, makeup | Size | Pack size |
| Televisions, consoles | Screen | Screen size, and split the rest |
| Phones, laptops | Display | Screen size, and split the rest |
| Phones, laptops | Chip | Processor |
| Watches, wearables | Case | Case size and Material |
| Ride-ons, cycles | Wheel | Wheel size |
| Plants | Height | Plant height |
| Skincare | Use | Format, where it says what the product is |

Splitting a value such as "6.3-inch OLED, 120 Hz" is an edit to the data, not an alias. Do it by hand from the same source page.

## Pages studied

Opened on 27 December 2026 as reference. No layout, wording or image is copied. "Phone" means also seen at 390 px.

| Kind | Pages opened | What it taught us |
|---|---|---|
| Fashion, bags | Allbirds men's shoes and a product page (partly covered), Mokobara luggage, Everlane tees (partly covered by a pop-up) | Large plain photos, few words, size choice beside the price |
| Beauty | Minimalist skin and a product page, Space NK makeup (partly covered) | Pack size beside price; type, ingredient and skin filters |
| Electronics | Samsung India TVs, Headphone Zone headphones and a product page | Screen size leads; one line of type under the name; compare on the card |
| Large appliances | Samsung India refrigerators and washing machines | Litres first, then door type and energy rating |
| Furniture | IKEA India furniture and sofas (phone), an IKEA product page, Wooden Street sofas | Seats lead; department front starts with rooms and categories; measurements get their own place |
| Grocery | Blue Tokai coffee (phone) and a product page, Vahdam green tea, Ocado front | Taste is the card line; roast and flavour filters |
| Health | HealthKart front | Tabs by kind of product |
| Kids and baby | FirstCry front (phone), R for Rabbit strollers | Age and weight filters |
| Books | Crossword fiction and a product page, Penguin UK fiction | Cover, title, author, then format; pages and language on the product page |
| Stationery | Cult Pens fountain pens (phone) and Lamy pens, Scooboo fountain pens | Tip size and colour are the filters |
| Garden | Ugaoo indoor plants (phone) and an offer page | Round category row, then one short fact on each card |
| Tools | Toolstation front, Bosch DIY front (covered by a cookie notice) | Little learned beyond the category front |
| Car and bike | Halfords motoring and dash cams, Studds front | Category grid first; resolution and viewing angle filters |
| Pets | Supertails dog food (phone) and a product page, Heads Up For Tails dog food | Life stage, breed size and pack size |
| Sports | Decathlon India front (phone) | Shop by sport, then by price step |
| Music | Bajaao acoustic guitars (phone) and a product page, Thomann dreadnought guitars | Size and top wood; three short facts for each guitar |

**Refused or did not load, and left alone:** Uniqlo, Myntra, Nykaa, Sephora, Boots, John Lewis, Croma, Reliance Digital, LG India, Currys, AO, Pepperfry, Wakefit, BigBasket, Mothercare, Waterstones, Bookshop.org, Blackwell's, JetPens, Screwfix, Titan.

Large marketplaces are missing from this list, and the tools, health and baby advice rests more on general shop practice and our own data than on pages seen.
