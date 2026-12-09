import { catalogBrands, catalogCategories, catalogProducts, catalogTags } from "../seed/catalog-data"
const dup = (a: string[]) => a.filter((v, i) => a.indexOf(v) !== i)
const brandNames = new Set(catalogBrands.map(b => b.name))
const brandSlugs = new Set(catalogBrands.map(b => b.slug))
const catSlugs = new Set(catalogCategories.map(c => c.slug))
const missingBrand = catalogProducts.filter(p => !brandNames.has(p.brand)).map(p => `${p.slug}:${p.brand}`)
const missingCat = catalogProducts.filter(p => !catSlugs.has(p.category)).map(p => `${p.slug}:${p.category}`)
const perCat: Record<string, number> = {}
for (const p of catalogProducts) perCat[p.category] = (perCat[p.category] ?? 0) + 1
const noImageKey = catalogProducts.filter(p => !p.imageKey).map(p => p.slug)
console.log(JSON.stringify({
  products: catalogProducts.length,
  brands: catalogBrands.length,
  categories: catalogCategories.length,
  tags: catalogTags.length,
  duplicateSlugs: dup(catalogProducts.map(p => p.slug)),
  duplicateSkus: dup(catalogProducts.map(p => p.sku)),
  duplicateBrandNames: dup(catalogBrands.map(b => b.name)),
  duplicateBrandSlugs: dup(catalogBrands.map(b => b.slug)),
  duplicateCategorySlugs: dup(catalogCategories.map(c => c.slug)),
  missingBrand, missingCat, noImageKey,
  variants: catalogProducts.reduce((n, p) => n + (p.variants?.length ?? 0), 0),
  perCat,
}, null, 1))
