# Stocking a category

The rules for putting real products on a shelf.

1. **Pick** from the brand's own Indian shop, or a named Indian shop that sells the brand. In stock, priced in rupees, with a sharp photo.
2. **20 to 24 products per sub-category.** A sub-category with fewer than 20 stays hidden; its products still show in the category. A category shows with any stock at all. Which category a sub-category is listed in is set in `taxonomy.ts` and follows the agreed category list.
3. **A real range.** Several brands where they exist, a spread of prices, the products a shopper expects first. One product once: other colours, sizes and pack counts of the same product are not new products. No combos, renewed items, spares, refills, samples, free gifts or subscriptions (unless the sub-category is about refills).
4. **Right shelf.** If you would not look for it there, it does not go there.
5. **Facts only from the source page.** Brand as the brand writes it. A clean short name: brand, product, the variant that matters (size, weight, capacity). Drop marketing words, emoji, capitals and search padding.
6. **Copy.** Simple English, sentence case, no em dashes. Description: one or two short sentences, up to 220 letters. Two to four highlights, up to 60 letters each. Two to eight specs with short labels, and the same label for the same fact across the category (Material, Weight, Capacity, Colour, Size, Warranty, Battery life), because shoppers filter on them.
7. **No health or medical claims**, no "best", no "guaranteed", no ratings, no review quotes, no discounts, no mention of MRP. Medicines are not sold here. Nothing for adults only: no alcohol, tobacco, knives sold as weapons, or live animals.
8. **Price** is the brand's current selling price for the variant named. `brand` when it is from the brand's own shop, `seller` from another named shop, `sample` if neither.
9. **Photos.** First: the whole product alone, on a plain ground, nothing written over it. Second: another real view, or the product in use, with no text, badges, prices or collage. If there is no clean second photo, use one. Never a photo with a person's face as the first view, unless it is clothing. At least 1,000 pixels wherever the brand has it.
10. **Look at every photo** on the contact sheets. Wrong product, text over the picture, cut-off or blurred: change the photo or the product.
11. **Labels.** Use the spec labels and value forms in section 5 of `DEPARTMENT-DESIGN.md`, card labels first. Filters and the line on each card depend on them.
12. **The photo matches the listing.** Enlarge the photo and read it. The size, count, colour and model printed or shown must be the ones named and priced. A multipack may show one unit when the name says "4 x 80 g".
13. **No boxed photos.** Run `node scripts/photo-boxes.mjs`. Redo what it lists with `--again=name,name`, look again, and change the photo if the box stays.

Tool: `node scripts/stock-shelf.mjs <picks.json>`. Shelves: `packages/mocks/src/catalogue/range/`.
