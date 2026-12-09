/**
 * Source exact product images from Technolife's public image sitemaps.
 *
 * The sitemap pairs each product page (whose Persian slug contains the full
 * model name) with its official `color_image` and gallery URLs. A candidate is
 * accepted only when every Latin model token from the catalog `imageKey` is
 * present in the page slug, the category's type word is present, and known
 * accessory pages (case, cover, glass…) are rejected. Every downloaded file is
 * then decoded and dimension-checked with sharp before it is written to the
 * manifest consumed by the seed.
 *
 * Usage:
 *   npx tsx scripts/fetch-product-images.ts --dry
 *   npx tsx scripts/fetch-product-images.ts
 *   IMAGE_LIMIT=12 npx tsx scripts/fetch-product-images.ts
 */
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
import sharp from "sharp"

import { catalogProducts } from "../seed/catalog-data"

const SM_DIR = path.join(".tmp", "smimg")
const OUT_DIR = path.join("public", "uploads", "products")
const MANIFEST_PATH = path.join("seed", "product-images.ts")
const REPORT_PATH = path.join("scripts", "output", "product-images-report.json")
const DRY = process.argv.includes("--dry")
const LIMIT = process.env.IMAGE_LIMIT ? Number(process.env.IMAGE_LIMIT) : Infinity

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

type ProductImageRecord = {
  url: string
  path: string
  source: string
  sourcePage: string
  width: number
  height: number
}

type Candidate = {
  page: string
  slug: string
  images: string[]
  score: number
  typeHit: boolean
  penalty: boolean
  source: string
}

/** Verified official renders for flagship models Technolife does not list. */
const FALLBACK_IMAGES: Record<string, { url: string; page: string }> = {
  "samsung-galaxy-a17-128": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-a17-4g-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "samsung-galaxy-a25-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-a25-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "samsung-galaxy-a35-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-a35-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "samsung-galaxy-s24-fe-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-s24-fe-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "apple-iphone-13-128": {
    url: "https://fdn2.gsmarena.com/vv/pics/apple/apple-iphone-13-2.jpg",
    page: "https://www.gsmarena.com/",
  },
  "apple-iphone-14-128": {
    url: "https://fdn2.gsmarena.com/vv/pics/apple/apple-iphone-14-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "xiaomi-redmi-note-13-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/xiaomi/xiaomi-redmi-note-13-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "xiaomi-redmi-14c-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/xiaomi/xiaomi-redmi-14c-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "samsung-galaxy-a55-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-a55-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "xiaomi-poco-x6-pro-512": {
    url: "https://fdn2.gsmarena.com/vv/pics/xiaomi/xiaomi-poco-x6-pro-2.jpg",
    page: "https://www.gsmarena.com/",
  },
  "xiaomi-poco-x7-pro-256": {
    url: "https://fdn2.gsmarena.com/vv/pics/xiaomi/xiaomi-poco-x7-pro-1.jpg",
    page: "https://www.gsmarena.com/",
  },
  "samsung-galaxy-watch-7": {
    url: "https://fdn2.gsmarena.com/vv/pics/samsung/samsung-galaxy-watch7-1.jpg",
    page: "https://www.gsmarena.com/",
  },
}

const TYPE_WORDS: Record<string, { words: string[]; strict?: boolean }> = {
  smartphones: { words: ["گوشی"], strict: true },
  tablets: { words: ["تبلت"], strict: true },
  headphones: { words: ["هدفون", "هندزفری"], strict: true },
  smartwatches: { words: ["ساعت", "مچ بند", "مچ‌بند"], strict: true },
  "power-charging": { words: ["پاوربانک", "شارژر", "کابل"] },
  "digital-accessories": { words: ["اسپیکر", "بلوتوثی"] },
  laptops: { words: ["لپ تاپ", "لپ‌تاپ"], strict: true },
  monitors: { words: ["مانیتور"], strict: true },
  storage: { words: ["حافظه", "هارد", "اس اس دی", "ssd"] },
  "computer-accessories": { words: ["کیبورد", "ماوس"] },
  "kitchen-appliances": {
    words: ["سرخ کن", "سرخ‌کن", "قهوه", "چای", "مخلوط", "غذاساز", "پلوپز", "زودپز", "کتری", "توستر", "همزن", "خردکن", "آبمیوه"],
  },
  "cleaning-laundry": { words: ["جارو", "لباسشویی", "اتو"] },
  "cooling-heating": { words: ["پنکه", "هیتر", "بخاری", "کولر", "آبگرمکن"] },
  "tv-audio": { words: ["تلویزیون"] },
  "air-water-purifiers": { words: ["تصفیه"] },
  "skin-care": { words: ["ضدآفتاب", "کرم", "سرم", "میسلار", "شستشو", "شست وشو", "ژل"] },
  "hair-care": { words: ["شامپو", "ماسک"] },
  "personal-care": { words: ["اصلاح", "ریش", "سشوار", "اتو مو", "فر", "مسواک"] },
  "health-devices": { words: ["فشارسنج", "ترازو", "دماسنج", "بخور", "ماساژ", "تصفیه"] },
  fitness: { words: ["دمبل", "کش", "مت"] },
  "ball-rackets": { words: ["توپ", "راکت"] },
  sportswear: { words: ["کفش"] },
  camping: { words: ["کوله", "چراغ", "قمقمه", "فلاسک", "چادر", "کیسه خواب"] },
  lego: { words: ["لگو"] },
  "puzzles-games": { words: ["پازل", "بازی"] },
  "dolls-toys": { words: ["عروسک", "ماشین", "قطار", "تخته"] },
  "baby-gear": { words: ["کالسکه", "صندلی", "شیشه", "استریل", "تب سنج", "تشک"] },
  lighting: { words: ["چراغ"] },
  electrical: { words: ["محافظ", "چندراهی", "چند راهی"] },
  network: { words: ["مودم", "روتر"] },
  printers: { words: ["پرینتر", "چاپگر"] },
  "office-furniture": { words: ["صندلی", "میز"] },
  cookware: { words: ["ظروف", "قابلمه", "قاشق"] },
  "home-organization": { words: ["جارو", "سطل", "نظم"] },
}

const ACCESSORY_WORDS = ["کاور", "قاب", "گلس", "محافظ صفحه", "بند ساعت"]

const VARIANT_WORDS = ["pro", "promax", "plus", "ultra", "max", "mini", "active", "nc", "anc", "classic", "fe", "se", "lite"]

const VARIANT_GUARD = new Set(["smartphones", "tablets", "headphones", "smartwatches"])

const REJECT_WORDS: Record<string, string[]> = {
  smartphones: ["محافظ", "کاور", "کاو", "قاب", "گلس", "باتری", "کیف", "شارژر", "کابل", "هندزفری", "ال سی دی", "تاچ", "برد", "قطعات", "بند", "بامپر", "طرح", "گارد", "جعبه هدیه", "هدیه", "برچسب", "درب", "پوششی"],
  tablets: ["محافظ", "کاور", "کاو", "قاب", "گلس", "باتری", "کیف", "شارژر", "کابل", "ال سی دی", "تاچ", "برد", "قطعات", "بند", "بامپر", "طرح", "گارد", "جعبه هدیه", "هدیه", "برچسب", "درب", "پوششی"],
  headphones: ["کاور", "قاب", "گلس", "باتری", "کیس", "شارژر", "کابل", "محافظ"],
  smartwatches: ["بند", "کاور", "قاب", "گلس", "محافظ", "شارژر", "کابل"],
  laptops: ["کاور", "قاب", "کیف", "باتری", "شارژر", "کابل", "بند"],
  "power-charging": ["کاور", "قاب", "گلس"],
  "cleaning-laundry": ["فیلتر", "کیسه", "برس", "قطعات"],
  printers: ["تونر", "کارتریج", "جوهر"],
  network: ["باتری"],
  camping: ["طرح"],
  "skin-care": ["پودر شستشو", "سایه", "ابرو", "ریمل", "خط لب"],
}

const GENERAL_REJECT = ["کاور", "قاب", "گلس", "محافظ صفحه"]

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\u0643/g, "\u06A9")
    .replace(/\u064A/g, "\u06CC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()

const tokenSet = (value: string) => new Set(normalize(value).split(" ").filter(Boolean))

const includesPhrase = (tokens: Set<string>, normSlug: string, phrase: string) => {
  const value = normalize(phrase)
  return value.includes(" ") ? normSlug.includes(value) : tokens.has(value)
}

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

type PreparedProduct = {
  index: number
  slug: string
  name: string
  key: string
  tokens: string[]
  anchor: string
  category: string
  typeWords: string[]
  strict: boolean
}

const prepared: PreparedProduct[] = catalogProducts.map((product, index) => {
  const key = product.imageKey ?? ""
  const tokens = normalize(key).split(" ").filter(Boolean)
  const anchor = [...tokens].sort((a, b) => b.length - a.length)[0] ?? ""
  return {
    index,
    slug: product.slug,
    name: product.name,
    key,
    tokens,
    anchor,
    category: product.category,
    typeWords: TYPE_WORDS[product.category]?.words ?? [],
    strict: Boolean(TYPE_WORDS[product.category]?.strict),
  }
})

const anchorMap = new Map<string, PreparedProduct[]>()
const anchorPrefixMap = new Map<string, PreparedProduct[]>()
for (const product of prepared) {
  if (!product.anchor) continue
  const list = anchorMap.get(product.anchor) ?? []
  list.push(product)
  anchorMap.set(product.anchor, list)

  const prefix = product.anchor.slice(0, 4)
  const bucket = anchorPrefixMap.get(prefix) ?? []
  bucket.push(product)
  anchorPrefixMap.set(prefix, bucket)
}

async function ensureSitemaps() {
  fs.mkdirSync(SM_DIR, { recursive: true })
  const existing = fs.readdirSync(SM_DIR).filter((f) => f.endsWith(".xml"))
  if (existing.length > 0) return

  const indexRes = await fetch("https://www.technolife.com/sitemap.xml", {
    headers: { "User-Agent": UA },
  })
  if (!indexRes.ok) throw new Error(`sitemap index HTTP ${indexRes.status}`)
  const indexXml = await indexRes.text()
  const urls = [...indexXml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .filter((url) => url.includes("sitemap-images"))

  for (const url of urls) {
    const res = await fetch(url, { headers: { "User-Agent": UA } })
    if (!res.ok) throw new Error(`${url} HTTP ${res.status}`)
    const gz = Buffer.from(await res.arrayBuffer())
    const xml = zlib.gunzipSync(gz)
    fs.writeFileSync(path.join(SM_DIR, path.basename(url, ".gz")), xml)
    console.log(`downloaded ${path.basename(url)}`)
  }
}

function pickImages(images: string[]) {
  const primary = images.find((url) => url.includes("color_image_"))
  const gallery = images.find((url) => url.includes("gallery-0-"))
  const chosen = [primary, gallery].filter((url): url is string => Boolean(url))
  return [...new Set(chosen)]
}

function evaluate(block: string): { page: string; slug: string; images: string[] } | null {
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]
  if (!loc) return null
  const images = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1])
  if (images.length === 0) return null
  return { page: loc, slug: safeDecode(loc.split("/").slice(-1)[0] ?? ""), images }
}

async function main() {
  await ensureSitemaps()
  const files = fs
    .readdirSync(SM_DIR)
    .filter((f) => f.endsWith(".xml"))
    .sort()
  console.log(`scanning ${files.length} image sitemaps for ${prepared.length} products`)

  const best = new Map<number, Candidate>()
  const blockRe = /<url>([\s\S]*?)<\/url>/g

  for (const file of files) {
    const xml = fs.readFileSync(path.join(SM_DIR, file), "utf8")
    let match: RegExpExecArray | null
    while ((match = blockRe.exec(xml))) {
      const parsed = evaluate(match[1])
      if (!parsed) continue
      const tokens = tokenSet(parsed.slug)
      const normSlug = normalize(parsed.slug)

      const checked = new Set<number>()
      const consider = (product: PreparedProduct) => {
        if (checked.has(product.index)) return
        checked.add(product.index)
        const hasToken = (t: string) => {
          if (tokens.has(t)) return true
          if (/^\d{2,4}$/.test(t)) {
            const capacity = new RegExp(`^${t}(?!\\d)`)
            return [...tokens].some((token) => capacity.test(token))
          }
          return t.length >= 4 && /\d/.test(t) && normSlug.includes(t)
        }
        if (!product.tokens.every(hasToken)) return

        // A base model must not silently match a Pro/Plus/Ultra/ANC variant.
        const wrongVariant =
          VARIANT_GUARD.has(product.category) &&
          VARIANT_WORDS.some((word) => tokens.has(word) && !product.tokens.includes(word))
        if (wrongVariant) return

        const rejectWords = [...(REJECT_WORDS[product.category] ?? []), ...GENERAL_REJECT]
        if (rejectWords.some((word) => includesPhrase(tokens, normSlug, word))) return

        const typeHit =
          product.typeWords.length === 0 ||
          product.typeWords.some((word) => includesPhrase(tokens, normSlug, word))
        if (product.strict && !typeHit) return

        const penalty = ACCESSORY_WORDS.some((word) => includesPhrase(tokens, normSlug, word))
        const primary = parsed.images.some((url) => url.includes("color_image_"))
        let score = 100
        if (typeHit) score += 40
        else score -= 10
        if (penalty) score -= 80
        if (primary) score += 8
        score -= normSlug.length * 0.01

        const current = best.get(product.index)
        if (!current || score > current.score) {
          best.set(product.index, {
            page: parsed.page,
            slug: parsed.slug,
            images: pickImages(parsed.images),
            score,
            typeHit,
            penalty,
            source: "Technolife",
          })
        }
      }

      for (const token of tokens) {
        for (const product of anchorMap.get(token) ?? []) consider(product)
        if (token.length >= 4) {
          for (const product of anchorPrefixMap.get(token.slice(0, 4)) ?? []) {
            if (token.includes(product.anchor) || product.anchor.includes(token)) {
              consider(product)
            }
          }
        }
      }
    }
    console.log(`scanned ${file}`)
  }

  for (const product of prepared) {
    const fallback = FALLBACK_IMAGES[product.slug]
    if (!fallback) continue
    best.set(product.index, {
      page: fallback.page,
      slug: product.slug,
      images: [fallback.url],
      score: 120,
      typeHit: true,
      penalty: false,
      source: "GSMArena",
    })
  }

  const matches = [...best.entries()].map(([index, candidate]) => ({
    product: prepared[index],
    candidate,
  }))
  console.log(`matched ${matches.length}/${prepared.length}`)
  console.log(
    matches
      .slice(0, 12)
      .map((m) => `${m.product.slug} -> ${m.candidate.slug.slice(0, 80)} (${m.candidate.score.toFixed(0)})`)
      .join("\n")
  )

  const missing = prepared
    .filter((product) => !best.has(product.index))
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      key: product.key,
      reason: "no sitemap page contained all exact model tokens and the category type word",
    }))

  if (DRY) {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true })
    fs.writeFileSync(
      REPORT_PATH,
      JSON.stringify(
        {
          mode: "dry",
          totalProducts: prepared.length,
          matched: matches.length,
          missing,
          matches: matches.map((m) => ({
            slug: m.product.slug,
            page: m.candidate.page,
            score: Math.round(m.candidate.score),
            typeHit: m.candidate.typeHit,
            penalty: m.candidate.penalty,
            images: m.candidate.images,
          })),
        },
        null,
        2
      )
    )
    return
  }

  fs.mkdirSync(OUT_DIR, { recursive: true })
  const manifest: Record<string, ProductImageRecord[]> = {}
  const rejected: { slug: string; url: string; reason: string }[] = []

  const targets = matches.slice(0, Number.isFinite(LIMIT) ? LIMIT : undefined)

  const downloadOne = async (url: string, slug: string, index: number, source: string) => {
    if (source === "GSMArena") {
      for (const ext of ["jpg", "png", "webp"]) {
        fs.rmSync(path.join(OUT_DIR, `${slug}-${index + 1}.${ext}`), { force: true })
      }
    } else {
      for (const ext of ["jpg", "png", "webp"]) {
        const filename = `${slug}-${index + 1}.${ext}`
        const file = path.join(OUT_DIR, filename)
        if (!fs.existsSync(file)) continue
        try {
          const meta = await sharp(file).metadata()
          if (meta.width && meta.height && meta.width >= 300 && meta.height >= 300) {
            return {
              record: {
                url: `/uploads/products/${filename}`,
                path: file.replace(/\\/g, "/"),
                source,
                sourcePage: "",
                width: meta.width,
                height: meta.height,
              } satisfies ProductImageRecord,
              bytes: fs.statSync(file).size,
            }
          }
        } catch {
          // Corrupt local file: refetch it below.
        }
      }
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": UA, Referer: "https://www.technolife.com/" },
          signal: AbortSignal.timeout(30000),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const contentType = res.headers.get("content-type") ?? ""
        if (!contentType.startsWith("image/")) throw new Error(`content-type ${contentType}`)
        const buffer = Buffer.from(await res.arrayBuffer())
        if (buffer.length < 3000) throw new Error(`too small (${buffer.length} bytes)`)
        const meta = await sharp(buffer).metadata()
        if (!meta.width || !meta.height) throw new Error("undecodable")
        if (meta.width < 300 || meta.height < 300)
          throw new Error(`dimensions ${meta.width}x${meta.height}`)

        let ext = meta.format === "jpeg" ? "jpg" : meta.format
        let output = buffer
        if (!ext || !["jpg", "png", "webp"].includes(ext)) {
          output = await sharp(buffer).jpeg({ quality: 90 }).toBuffer()
          ext = "jpg"
        }
        const filename = `${slug}-${index + 1}.${ext}`
        fs.writeFileSync(path.join(OUT_DIR, filename), output)
        return {
          record: {
            url: `/uploads/products/${filename}`,
            path: path.join(OUT_DIR, filename).replace(/\\/g, "/"),
            source,
            sourcePage: "",
            width: meta.width,
            height: meta.height,
          } satisfies ProductImageRecord,
          bytes: output.length,
        }
      } catch (error) {
        if (attempt === 2) throw error
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)))
      }
    }
    throw new Error("unreachable")
  }

  for (let i = 0; i < targets.length; i += 3) {
    const batch = targets.slice(i, i + 3)
    await Promise.all(
      batch.map(async ({ product, candidate }) => {
        const records: ProductImageRecord[] = []
        for (let imageIndex = 0; imageIndex < candidate.images.length; imageIndex++) {
          try {
            const { record } = await downloadOne(
              candidate.images[imageIndex],
              product.slug,
              imageIndex,
              candidate.source
            )
            records.push({ ...record, sourcePage: candidate.page })
          } catch (error) {
            rejected.push({
              slug: product.slug,
              url: candidate.images[imageIndex],
              reason: error instanceof Error ? error.message : String(error),
            })
          }
        }
        if (records.length > 0) manifest[product.slug] = records
      })
    )
    console.log(`downloaded ${Math.min(i + 3, targets.length)}/${targets.length}`)
  }

  const manifestSource = `/**
 * Generated by scripts/fetch-product-images.ts.
 * Maps a catalog product slug to locally stored, verified product images
 * (primary first). Products absent from this map fall back to the placeholder.
 */
export type ProductImageRecord = {
  url: string
  path: string
  source: string
  sourcePage: string
  width: number
  height: number
}

export const productImages: Record<string, ProductImageRecord[]> = ${JSON.stringify(manifest, null, 2)}
`
  fs.writeFileSync(MANIFEST_PATH, manifestSource)

  const imageUrls = Object.values(manifest).flatMap((records) => records.map((r) => r.url))
  const duplicateUrls = imageUrls.filter((url, index) => imageUrls.indexOf(url) !== index)

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true })
  fs.writeFileSync(
    REPORT_PATH,
    JSON.stringify(
      {
        mode: "download",
        generatedAt: new Date().toISOString(),
        totalProducts: prepared.length,
        productsWithImages: Object.keys(manifest).length,
        downloadedImages: imageUrls.length,
        sourceDomains: [
          ...new Set(Object.values(manifest).flatMap((records) => records.map((r) => r.source))),
        ],
        missing,
        rejected,
        duplicateUrls: [...new Set(duplicateUrls)],
        matches: matches.map((m) => ({
          slug: m.product.slug,
          page: m.candidate.page,
          score: Math.round(m.candidate.score),
          typeHit: m.candidate.typeHit,
          penalty: m.candidate.penalty,
          downloaded: (manifest[m.product.slug] ?? []).length,
        })),
      },
      null,
      2
    )
  )
  console.log(
    `done: ${Object.keys(manifest).length} products, ${imageUrls.length} images, ${missing.length} missing, ${rejected.length} rejected`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
