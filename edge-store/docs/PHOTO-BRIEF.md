# Marketplace photo brief and shot list

Status: **superseded.** The plan is now real product photos from the brands, for 500 products: see `PHOTO-LIST.csv`. The sizes and the white-ground rule below still apply; the generated-picture shot list does not. No pictures were generated and no credits spent.
Goal: remove every stock photo and make all 101 products look like one shoot.

## The look

- A real studio photograph, never a render: true material texture, tiny natural imperfections, sharp front to back.
- Vivid, true product colour. One large soft light from the upper left, clean edge highlights, a short soft contact shadow.
- Ground: pure neutral white (#FFFFFF at the edges), so it sits flush with cards and hero discs. No cream or grey cast.
- Camera: 85 mm look, slightly above the product, three-quarter view facing left. Bottles, cans and tubes straight on. Shoes as a pair. Watches upright.
- Whole product in frame, centred, long side 66 to 70% of the square. Keep the top 18% clear: the badge and heart sit there.
- Colours: burgundy, blush, lilac, cobalt, teal, red, yellow, green, black, white, steel. **No ivory, brown or orange.**
- No logos, lettering, people, hands, props or borders. Screens show the EDGE pink wallpaper, added afterwards.

## Sizes

| Slot | Shown at (web / phone) | Picture needed |
|---|---|---|
| Product page | 622 px / 390 px square | 2000 × 2000 master (sharp at 3x on phone: 1170) |
| Product card, wishlist, similar | 230 to 293 px / 166 to 171 px | same master |
| Hero disc | 340 px, plus 132 and 108 / 176 px | same master, clear of the circle's edge |
| Category tile | 139 px / 106 px | same master of the lead product |
| Sub-category tile | 121 px / 127 px | same master |
| Promo: points + cash | 255 × 234 / 142 × 239 px | 1200 × 1400, subject in the middle 60% |

Deliver sRGB JPEG, quality 90 or better, one file per picture. Never enlarge a smaller picture to reach a size.

## Base prompt

> Studio product photograph of [PICTURE], unbranded, whole product in frame, centred, filling about 68% of a square frame, three-quarter view facing left, 85 mm lens, large soft light from upper left, crisp edge highlights, true vivid colour, real material texture, short soft contact shadow, pure white seamless background, sharp focus throughout. No text, no logo, no people, no props.

Second and third views use the approved first picture as the reference, so it stays the same object: view 2 is the back or side, view 3 is a close material detail or the product open. A crop of view 1 is never a second view.

## Check every picture

Zoom to 100%: straight edges, correct buttons and ports, no melted detail, no stray letters, watch hands and dials believable. Then view it in its card beside its neighbours. Reject anything that needs explaining.

## Real brands: decision needed

44 products in the first range carry real brand names (Sony, Apple, Nike and others). A generated picture must not be passed off as a real branded item. Either rename them to our sample brands (recommended, one consistent shoot) or use official photos supplied by those brands. In the list, "First range" pictures assume the rename.

## Count

| | Pictures |
|---|---|
| First view, 101 products | 101 |
| Second and third views, 12 lead products | 24 |
| Colour options (controller black, cabin suitcase graphite, die-cast car black) | 3 |
| Promo: points + cash | 1 |
| Already owned, from r360-imagery | -3 |
| **To generate** | **126** |

Hero, category and sub-category pictures reuse product masters.

## Shot list: products

### Electronics

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 1 | `sony-wh-ch720n` | Over-ear headphones, matt navy | 1 | First range |
| 2 | `sony-wh-1000xm5` | REUSE: graphite over-ear headphones (r360-imagery). **This is the sample** | 3 | First range |
| 3 | `boat-rockerz-450` | On-ear headphones, matt black | 1 | First range |
| 4 | `apple-airpods-2` | White stem earbuds in an open case | 1 | First range |
| 5 | `bose-soundlink-mini-2` | Compact speaker, silver metal | 1 | First range |
| 6 | `boat-stone-1200` | Portable speaker, cobalt | 1 | First range |
| 7 | `apple-watch-se-44` | REUSE: midnight-blue smartwatch (r360-imagery) | 1 | First range |
| 8 | `noise-colorfit-pro-5` | Square smartwatch, black, burgundy strap | 1 | First range |
| 9 | `xbox-wireless-controller` | Game controller, white | 1 | First range |
| 10 | `fujifilm-instax-mini-12` | Instant camera, pastel pink | 1 | First range |
| 11 | `nikon-d7500-kit` | DSLR with zoom lens, black | 1 | First range |
| 12 | `novaro-edge-pro-5g` | Graphite smartphone, front and back | 3 | Adobe |
| 13 | `novaro-lite-5g` | White smartphone | 1 | Adobe |
| 14 | `novaro-book-14` | Silver laptop, open | 3 | Adobe |
| 15 | `novaro-tab-11` | Tablet with stylus | 1 | Adobe |
| 16 | `auriq-pods-anc` | Black wireless earbuds with case | 3 | Adobe |
| 17 | `auriq-pods-air` | Grey wireless earbuds in their case | 1 | Adobe |
| 18 | `auriq-stem` | White wireless earbuds with case | 1 | Adobe |
| 19 | `novaro-power-20k` | Black power bank | 1 | Adobe |
| 20 | `novaro-vision-55` | Television showing a landscape | 1 | Adobe |
| 21 | `novaro-strike-mouse` | Black gaming mouse | 1 | Adobe |

### Home & kitchen

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 22 | `philips-smart-wifi-hero` | REUSE: white desk lamp (r360-imagery). Shape differs: product text must change with it | 1 | First range |
| 23 | `milton-aura-thermosteel-750` | Steel flask, matt black, no lettering | 1 | First range |
| 24 | `agaro-gooseneck-kettle` | Gooseneck kettle, matt black | 1 | First range |
| 25 | `ellementry-mug-set` | Two stoneware mugs, blush | 1 | First range |
| 26 | `ugaoo-fiddle-leaf-fig` | Fiddle leaf fig, white pot | 1 | First range |
| 27 | `ugaoo-aloe-vera` | Aloe vera, white pot | 1 | First range |
| 28 | `kettra-air-fryer-5l` | Black air fryer with open basket | 3 | Adobe |
| 29 | `kettra-mixer-750` | Red mixer grinder with three jars | 1 | Adobe |
| 30 | `kettra-blend-jug` | White countertop blender | 1 | Adobe |
| 31 | `kettra-espresso-15` | Steel and black coffee machine | 3 | Adobe |
| 32 | `kettra-espresso-pro` | Stainless-steel espresso machine | 1 | Adobe |
| 33 | `kettra-toaster-retro` | Retro toaster, blush (now champagne) | 1 | Adobe |
| 34 | `kettra-hand-blender` | Steel hand blender | 1 | Adobe |
| 35 | `novaro-sweep-robot` | Black robot vacuum | 1 | Adobe |
| 36 | `haven-moka-pot` | Red moka pot | 1 | Adobe |
| 37 | `haven-cookware-set` | Non-stick pans, steel handles (now copper) | 1 | Adobe |
| 38 | `haven-frying-pan` | Black frying pan | 1 | Adobe |
| 39 | `haven-dinner-plates` | Stack of pink stoneware plates | 1 | Adobe |
| 40 | `haven-candle-trio` | Three glass candles | 1 | Adobe |
| 41 | `haven-amber-candle` | Jar candle, clear glass (now amber) | 1 | Adobe |

### Fashion

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 42 | `micelo-martin-sunglasses-mm1001c5` | Aviators, silver frame, grey lens | 1 | First range |
| 43 | `nike-air-max-1` | Sneaker pair, white and burgundy (now orange) | 1 | First range |
| 44 | `puma-softride-enzo` | Running shoe pair, black | 1 | First range |
| 45 | `new-balance-997h` | Retro sneaker pair, grey and navy | 1 | First range |
| 46 | `levis-leather-bifold-wallet` | Bifold wallet, black (now brown) | 1 | First range |
| 47 | `casio-vintage-a158wa` | Digital watch, silver steel | 1 | First range |
| 48 | `kate-spade-round-crossbody` | Round crossbody, red | 1 | First range |
| 49 | `coach-sydney-satchel` | Satchel, burgundy | 1 | First range |
| 50 | `puma-essentials-cap` | Baseball cap, yellow | 1 | First range |
| 51 | `meridian-chrono-noir` | Black chronograph watch | 3 | Adobe |
| 52 | `meridian-minimal` | White-dial watch, black strap (now brown) | 1 | Adobe |
| 53 | `meridian-voyager` | Blue-dial marine watch | 1 | Adobe |
| 54 | `thread-tan-tote` | Structured tote, burgundy (now tan) | 3 | Adobe |
| 55 | `thread-tan-satchel` | Grey-mauve satchel | 1 | Adobe |
| 56 | `thread-tan-hobo` | Black slouch bag | 1 | Adobe |
| 57 | `thread-tan-belt` | Leather belt, black (now brown) | 1 | Adobe |
| 58 | `stridewell-pace` | Blue running shoes | 3 | Adobe |
| 59 | `stridewell-cloudlift` | Running shoe pair, lilac and white (now lilac and orange) | 1 | Adobe |
| 60 | `aarohi-drop-set` | Rose-gold earrings and pendant | 1 | Adobe |
| 61 | `aarohi-kundan` | Kundan and pearl earrings | 1 | Adobe |

### Beauty & wellness

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 62 | `kubra-cordless-hair-clipper` | Hair clipper, steel, with guards | 1 | First range |
| 63 | `adidas-vibes-chill-zone-edp` | Perfume bottle, blue glass | 1 | First range |
| 64 | `loreal-lash-paradise` | Mascara, pink tube, wand beside it | 1 | First range |
| 65 | `lakme-9to5-lipstick` | Lipstick, open, berry shade | 1 | First range |
| 66 | `kama-kumkumadi-oil` | Face oil, clear glass dropper (now amber) | 1 | First range |
| 67 | `jacques-bogart-one-man-show` | Square cologne bottle, black cap | 1 | First range |
| 68 | `skinn-titan-celeste` | Tall perfume bottle, clear and lilac | 1 | First range |
| 69 | `solace-dryer-rose` | Rose-gold hair dryer | 3 | Adobe |
| 70 | `solace-dryer-travel` | Blue hair dryer | 1 | Adobe |
| 71 | `solace-sonic-black` | Black electric toothbrush with spare heads | 1 | Adobe |
| 72 | `solace-sonic-cream` | Slim electric toothbrush, white (now cream) | 1 | Adobe |
| 73 | `solace-amber-serum` | Serum dropper, clear glass (now amber) | 1 | Adobe |
| 74 | `solace-hydra-drops` | Clear glass dropper bottle | 1 | Adobe |

### Travel gear

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 75 | `mokobara-transit-cabin` | Cabin suitcase, black | 1 | First range |
| 76 | `safari-pentagon-65` | Check-in suitcase, teal | 1 | First range |
| 77 | `mokobara-em-trunk` | Trunk suitcase, graphite, whole case in frame | 1 | First range |
| 78 | `hidesign-leather-weekender` | Weekender duffel, black leather (now brown) | 1 | First range |
| 79 | `mokobara-daypack` | Backpack, navy | 1 | First range |
| 80 | `mokobara-card-sleeve` | Card sleeve, burgundy leather | 1 | First range |
| 81 | `waypoint-cabin-green` | Green cabin suitcase | 3 | Adobe |
| 82 | `waypoint-check-yellow` | Yellow suitcase, open | 1 | Adobe |
| 83 | `waypoint-neck-pillow` | Blue neck pillow | 1 | Adobe |

### Kids

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 84 | `funskool-rubiks-cube` | Colour puzzle cube, whole cube in frame | 1 | First range |
| 85 | `lego-minifigures-series` | Small toy figure, own design | 1 | First range |
| 86 | `maisto-mercedes-sls-124` | Die-cast sports car, red, no maker marks | 1 | First range |
| 87 | `mirana-rc-monster-truck` | RC truck, blue, whole truck in frame | 1 | First range |
| 88 | `hamleys-plush-bear` | Plush bear, soft grey, whole toy (now brown, head only) | 1 | First range |
| 89 | `tinkerwood-engine` | Wooden pull-along engine, painted red and blue (now bare wood) | 1 | Adobe |
| 90 | `tinkerwood-train-set` | Wooden train on a track | 1 | Adobe |
| 91 | `tinkerwood-forest-blocks` | Building blocks, painted greens (now bare wood) | 1 | Adobe |
| 92 | `tinkerwood-rainbow-blocks` | Coloured wooden blocks | 1 | Adobe |
| 93 | `tinkerwood-balance-trike` | Red balance trike | 1 | Adobe |

### Sports & fitness

| # | Product id | Picture | Views | From |
|---|---|---|---|---|
| 94 | `peakform-hex-dumbbells` | Pink dumbbells | 1 | Adobe |
| 95 | `peakform-soft-dumbbells` | Coral dumbbells | 1 | Adobe |
| 96 | `peakform-yoga-pro` | Black yoga mat | 3 | Adobe |
| 97 | `peakform-yoga-violet` | Purple yoga mat | 1 | Adobe |
| 98 | `crease-badminton-racket` | Badminton racket and shuttle | 1 | Adobe |
| 99 | `crease-cricket-kit` | Cricket kit and bag | 1 | Adobe |
| 100 | `peakform-glide-scooter` | Folding scooter | 1 | Adobe |
| 101 | `stridewell-trainer` | Black and grey sports shoes | 1 | Adobe |

## Shot list: other

| Slot | Picture | Replaces |
|---|---|---|
| Promo: points + cash | A plain burgundy card standing beside a small blush gift box, blush ground | `/assets/photos/1563013544-824ae1b704d3.jpg` |
| "New arrivals" tile | Reuse `haven-dinner-plates` | `/assets/products/market/639907102.jpg` (set in `storefront.tsx`) |
