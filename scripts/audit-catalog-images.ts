import { catalogProducts } from "../seed/catalog-data"
import { productImages } from "../seed/product-images"
const selected = new Set(catalogProducts.map((p) => p.slug))
const verified = Object.keys(productImages)
const omitted = verified.filter((s) => !selected.has(s))
const condition: string[] = []
for (const p of catalogProducts) {
  const page = decodeURIComponent(productImages[p.slug][0].sourcePage)
  if (/استوک|جعبه باز|نات اکتیو|refurb/i.test(page)) condition.push(p.slug)
}
console.log(JSON.stringify({ selected: catalogProducts.length, verified: verified.length, omitted: omitted.length, omittedSlugs: omitted, conditionMismatch: condition.length, conditionSlugs: condition }, null, 2))
