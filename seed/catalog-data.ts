/**
 * Curated Persian storefront catalog.
 *
 * The pool below contains only real, currently marketed models whose exact
 * image was verified on Technolife (or an official manufacturer render when
 * Technolife did not list the model). Brand names and Latin model identifiers
 * are kept verbatim; Persian text is used for everything else. Ratings and
 * review counts are not invented and stay at zero until real reviews exist.
 *
 * `catalogProducts` is the final, size-capped seed selection (100 products).
 */

export type CatalogBrand = {
  name: string
  slug: string
  description: string
  website: string
}

export type CatalogCategory = {
  name: string
  slug: string
  parentSlug: string | null
  description: string
  sortOrder: number
  image: string | null
}

export type CatalogTag = string

export type CatalogVariant = {
  suffix: string
  color?: string
  size?: string
  price?: number
  stock?: number
}

export type CatalogProduct = {
  name: string
  slug: string
  sku: string
  brand: string
  category: string
  description: string
  shortDescription: string
  price: number
  discount: number
  stock: number
  rating: number
  ratingCount: number
  status: "draft" | "active" | "archived"
  isFeatured: boolean
  tags: string[]
  /** Latin model tokens used by the image sourcing script. */
  imageKey?: string
  /** Slug fragments that must NOT appear in the matched image page. */
  imageExclude?: string[]
  variants?: CatalogVariant[]
}

const b = (
  name: string,
  slug: string,
  website: string,
  description: string
): CatalogBrand => ({ name, slug, website, description })

export const catalogBrands: CatalogBrand[] = [
  b("Samsung", "samsung", "https://www.samsung.com", "برند کره‌ای گوشی، تبلت، تلویزیون و لوازم خانگی."),
  b("Xiaomi", "xiaomi", "https://www.mi.com", "برند چینی گوشی، پوشیدنی و لوازم خانه هوشمند."),
  b("Apple", "apple", "https://www.apple.com", "برند آمریکایی آیفون، ایرپاد و محصولات دیجیتال."),
  b("Anker", "anker", "https://www.anker.com", "برند لوازم جانبی و تجهیزات شارژ."),
  b("QCY", "qcy", "https://www.qcy.com", "برند هدفون و هندزفری بی‌سیم."),
  b("JBL", "jbl", "https://www.jbl.com", "برند آمریکایی تجهیزات صوتی."),
  b("ASUS", "asus", "https://www.asus.com", "برند تایوانی لپ‌تاپ و تجهیزات کامپیوتری."),
  b("Lenovo", "lenovo", "https://www.lenovo.com", "برند چندملیتی لپ‌تاپ و کامپیوتر."),
  b("HP", "hp", "https://www.hp.com", "برند آمریکایی لپ‌تاپ و چاپگر."),
  b("LG", "lg", "https://www.lg.com", "برند کره‌ای لوازم خانگی و نمایشگر."),
  b("Logitech", "logitech", "https://www.logitech.com", "برند سوئیسی لوازم جانبی کامپیوتر."),
  b("Western Digital", "western-digital", "https://www.westerndigital.com", "برند آمریکایی ذخیره‌سازی داده."),
  b("TP-Link", "tp-link", "https://www.tp-link.com", "برند تجهیزات شبکه و مودم."),
  b("D-Link", "d-link", "https://www.dlink.com", "برند تجهیزات شبکه و مودم."),
  b("Irancell", "irancell", "https://www.irancell.ir", "اپراتور و تولیدکننده مودم همراه ایرانی."),
  b("Canon", "canon", "https://www.canon.com", "برند ژاپنی چاپگر و تصویربرداری."),
  b("Hadron", "hadron", "https://hadron.ir", "برند ایرانی لوازم برقی و محافظ برق."),
  b("Part Electric", "part-electric", "", "برند ایرانی تجهیزات برقی ساختمان."),
  b("Tesco", "tesco", "", "برند ایرانی لوازم برقی و روشنایی."),
  b("Neelpar", "neelpar", "", "برند ایرانی مبلمان اداری."),
  b("DXRacer", "dxracer", "https://www.dxracer.com", "برند صندلی گیمینگ."),
  b("Pars Khazar", "pars-khazar", "https://www.parskhazar.com", "برند ایرانی لوازم خانگی برقی."),
  b("Philips", "philips", "https://www.philips.com", "برند هلندی لوازم خانگی، سلامت و مراقبت شخصی."),
  b("Bosch", "bosch", "https://www.bosch-home.com", "برند آلمانی لوازم خانگی."),
  b("Tefal", "tefal", "https://www.tefal.com", "برند فرانسوی لوازم آشپزخانه."),
  b("De'Longhi", "delonghi", "https://www.delonghi.com", "برند ایتالیایی قهوه‌ساز و لوازم آشپزخانه."),
  b("Nova", "nova", "", "برند ایرانی لوازم آشپزخانه."),
  b("Mabe", "mabe", "https://www.mabe.com", "برند مکزیکی لوازم خانگی."),
  b("Mieghel", "mieghel", "", "برند ایرانی لوازم آشپزخانه."),
  b("Feller", "feller", "", "برند لوازم آشپزخانه."),
  b("Panasonic", "panasonic", "https://www.panasonic.com", "برند ژاپنی لوازم خانگی و الکترونیک."),
  b("Moulinex", "moulinex", "https://www.moulinex.com", "برند فرانسوی لوازم آشپزخانه."),
  b("Nutricook", "nutricook", "https://nutricook.com", "برند زودپز و لوازم پخت‌وپز."),
  b("Gosonic", "gosonic", "", "برند لوازم صوتی و آشپزخانه."),
  b("Ninja", "ninja", "https://www.ninjakitchen.com", "برند آمریکایی لوازم آشپزخانه."),
  b("Snowa", "snowa", "https://www.snowa.ir", "برند ایرانی لوازم خانگی و تلویزیون."),
  b("Xvision", "xvision", "", "برند تلویزیون و نمایشگر."),
  b("Gery", "gery", "", "برند کولر گازی و لوازم سرمایشی."),
  b("Butan", "butan", "https://www.butan.ir", "برند ایرانی آبگرمکن و لوازم گرمایشی."),
  b("Barfab", "barfab", "", "برند ایرانی بخاری و لوازم گرمایشی."),
  b("Soft Water", "soft-water", "", "برند ایرانی دستگاه تصفیه آب خانگی."),
  b("MEC", "mec", "", "برند ایرانی لوازم برقی و تصفیه هوا."),
  b("Beurer", "beurer", "https://www.beurer.com", "برند آلمانی تجهیزات سلامت و مراقبت شخصی."),
  b("Omron", "omron", "https://www.omron.com", "برند ژاپنی تجهیزات پایش سلامت."),
  b("Braun", "braun", "https://www.braun.com", "برند آلمانی اصلاح و مراقبت شخصی."),
  b("Remington", "remington", "https://www.remington-europe.com", "برند آرایشی و مراقبت مو."),
  b("VGR", "vgr", "", "برند لوازم شخصی برقی."),
  b("Oral-B", "oral-b", "https://www.oralb.com", "برند مسواک برقی و بهداشت دهان."),
  b("May", "may", "", "برند ایرانی محصولات مراقبت پوست."),
  b("LaFarrar", "lafarrar", "", "برند ایرانی محصولات مراقبت پوست."),
  b("Alaro", "alaro", "", "برند ایرانی محصولات مراقبت پوست."),
  b("Cinere", "cinere", "https://www.cinere.ir", "برند ایرانی محصولات مراقبت پوست."),
  b("Caman", "caman", "", "برند ایرانی محصولات مراقبت پوست."),
  b("Neutrogena", "neutrogena", "https://www.neutrogena.com", "برند آمریکایی مراقبت پوست."),
  b("The Ordinary", "the-ordinary", "https://theordinary.com", "برند کانادایی سرم و مراقبت پوست."),
  b("Balance", "balance", "", "برند ایرانی محصولات مراقبت پوست."),
  b("Bioderma", "bioderma", "https://www.bioderma.com", "برند فرانسوی مراقبت پوست."),
  b("Garnier", "garnier", "https://www.garnier.com", "برند فرانسوی مراقبت پوست و مو."),
  b("Simple", "simple", "https://www.simple.co.uk", "برند مراقبت پوست مناسب پوست حساس."),
  b("Nivea", "nivea", "https://www.nivea.com", "برند آلمانی مراقبت پوست و بدن."),
  b("La Roche-Posay", "la-roche-posay", "https://www.laroche-posay.com", "برند فرانسوی مراقبت پوست حساس."),
  b("Avène", "avene", "https://www.eau-thermale-avene.com", "برند فرانسوی مراقبت پوست حساس."),
  b("L'Oréal", "loreal", "https://www.lorealparis.com", "برند فرانسوی مراقبت مو و زیبایی."),
  b("Head & Shoulders", "head-shoulders", "https://www.headandshoulders.com", "برند شامپو ضدشوره."),
  b("Folica", "folica", "", "برند ایرانی شامپو و مراقبت مو."),
  b("Tonzip", "tonzip", "", "برند تجهیزات تمرین خانگی."),
  b("Adidas", "adidas", "https://www.adidas.com", "برند آلمانی پوشاک و تجهیزات ورزشی."),
  b("Molten", "molten", "https://www.molten.com", "برند ژاپنی توپ‌های ورزشی."),
  b("Yonex", "yonex", "https://www.yonex.com", "برند ژاپنی راکت و تجهیزات بدمینتون."),
  b("Wilson", "wilson", "https://www.wilson.com", "برند آمریکایی تجهیزات تنیس."),
  b("Nike", "nike", "https://www.nike.com", "برند آمریکایی کفش و پوشاک ورزشی."),
  b("Skechers", "skechers", "https://www.skechers.com", "برند آمریکایی کفش ورزشی و پیاده‌روی."),
  b("Deuter", "deuter", "https://www.deuter.com", "برند آلمانی کوله‌پشتی و تجهیزات کوهنوردی."),
  b("Petzl", "petzl", "https://www.petzl.com", "برند فرانسوی تجهیزات کوهنوردی و روشنایی."),
  b("Stanley", "stanley", "https://www.stanley1913.com", "برند آمریکایی قمقمه و ظروف سفر."),
  b("Santeco", "santeco", "", "برند فلاسک و ظروف نوشیدنی."),
  b("FTI", "fti", "", "برند چادر مسافرتی و تجهیزات کمپینگ."),
  b("Kolegavi", "kolegavi", "", "برند کیسه خواب و تجهیزات کمپینگ."),
  b("Powerband", "powerband", "", "برند کش و تجهیزات تمرین ورزشی."),
  b("LEGO", "lego", "https://www.lego.com", "برند دانمارکی اسباب‌بازی ساختنی."),
  b("Barbie", "barbie", "https://shop.mattel.com", "برند عروسک آمریکایی."),
  b("Babyland", "babyland", "", "برند ایرانی لوازم کودک."),
  b("Delijan", "delijan", "", "برند ایرانی کالسکه و لوازم کودک."),
  b("Dr. Brown's", "dr-browns", "https://www.drbrowns.com", "برند آمریکایی شیشه شیر و لوازم نوزاد."),
  b("Limon", "limon", "", "برند ایرانی لوازم نظم‌دهی و خانه."),
  b("Zarsab", "zarsab", "", "برند ایرانی ظروف آشپزخانه."),
  b("Nab Steel", "nab-steel", "", "برند ایرانی سرویس قاشق و چنگال."),
  b("Aroos", "aroos", "", "برند ایرانی ظروف چدن آشپزخانه."),
  b("متفرقه", "generic", "", "محصولات بدون برند تجاری مشخص."),
]

const c = (
  name: string,
  slug: string,
  parentSlug: string | null,
  sortOrder: number,
  description: string
): CatalogCategory => ({
  name,
  slug,
  parentSlug,
  sortOrder,
  description,
  image: null,
})

export const catalogCategories: CatalogCategory[] = [
  c("موبایل و تبلت", "mobile-tablets", null, 1, "گوشی موبایل و تبلت"),
  c("کالای دیجیتال", "digital", null, 2, "هدفون، پوشیدنی و لوازم جانبی دیجیتال"),
  c("کامپیوتر و تجهیزات", "computers", null, 3, "لپ‌تاپ، مانیتور و تجهیزات کامپیوتری"),
  c("لوازم خانگی", "home-appliances", null, 4, "لوازم برقی و تجهیزات خانگی"),
  c("زیبایی و سلامت", "beauty-health", null, 5, "مراقبت پوست، مو و سلامت"),
  c("ورزش و سفر", "sports-travel", null, 6, "تجهیزات ورزشی، کفش و کمپینگ"),
  c("کودک و اسباب‌بازی", "kids-toys", null, 7, "اسباب‌بازی و لوازم کودک"),
  c("خانه و آشپزخانه", "home-kitchen", null, 8, "ظروف، روشنایی و لوازم کاربردی خانه"),

  c("گوشی موبایل", "smartphones", "mobile-tablets", 1, "گوشی‌های هوشمند اندروید و iOS"),
  c("تبلت", "tablets", "mobile-tablets", 2, "تبلت‌های آموزشی و سرگرمی"),
  c("هدفون و هندزفری", "headphones", "digital", 1, "هدفون، هندزفری و تجهیزات صوتی شخصی"),
  c("ساعت و مچ‌بند هوشمند", "smartwatches", "digital", 2, "ساعت هوشمند و مچ‌بند ورزشی"),
  c("پاوربانک و شارژر", "power-charging", "digital", 3, "پاوربانک، شارژر و کابل"),
  c("لوازم جانبی دیجیتال", "digital-accessories", "digital", 4, "اسپیکر و لوازم جانبی دیجیتال"),
  c("لپ‌تاپ", "laptops", "computers", 1, "لپ‌تاپ اداری، دانشجویی و گیمینگ"),
  c("مانیتور", "monitors", "computers", 2, "نمایشگر کامپیوتر"),
  c("تجهیزات ذخیره‌سازی", "storage", "computers", 3, "SSD، هارد دیسک و حافظه"),
  c("لوازم جانبی کامپیوتر", "computer-accessories", "computers", 4, "کیبورد، ماوس و لوازم جانبی"),
  c("لوازم برقی آشپزخانه", "kitchen-appliances", "home-appliances", 1, "سرخ‌کن، قهوه‌ساز و لوازم پخت‌وپز"),
  c("نظافت و شست‌وشو", "cleaning-laundry", "home-appliances", 2, "جاروبرقی، ماشین لباسشویی و نظافت"),
  c("سرمایش و گرمایش", "cooling-heating", "home-appliances", 3, "پنکه، بخاری، کولر گازی و آبگرمکن"),
  c("صوتی و تصویری", "tv-audio", "home-appliances", 4, "تلویزیون و تجهیزات صوتی"),
  c("تصفیه هوا و آب", "air-water-purifiers", "home-appliances", 5, "تصفیه هوا و تصفیه آب خانگی"),
  c("مراقبت پوست", "skin-care", "beauty-health", 1, "ضدآفتاب، سرم و مرطوب‌کننده"),
  c("مراقبت مو", "hair-care", "beauty-health", 2, "شامپو و ماسک مو"),
  c("لوازم شخصی برقی", "personal-care", "beauty-health", 3, "اصلاح، سشوار و مسواک برقی"),
  c("سلامت و سنجش", "health-devices", "beauty-health", 4, "فشارسنج، ترازو و دماسنج"),
  c("تجهیزات ورزشی", "fitness", "sports-travel", 1, "دمبل، کش و مت ورزشی"),
  c("توپ و راکت", "ball-rackets", "sports-travel", 2, "توپ فوتبال، والیبال و راکت"),
  c("کفش و پوشاک ورزشی", "sportswear", "sports-travel", 3, "کفش ورزشی و پوشاک"),
  c("کمپینگ و کوهنوردی", "camping", "sports-travel", 4, "کوله، چادر، کیسه خواب و فلاسک"),
  c("لگو و ساختنی", "lego", "kids-toys", 1, "ست‌های ساختنی لگو"),
  c("بازی فکری و پازل", "puzzles-games", "kids-toys", 2, "پازل و بازی‌های فکری"),
  c("عروسک و اسباب‌بازی", "dolls-toys", "kids-toys", 3, "عروسک، ماشین و قطار"),
  c("لوازم کودک", "baby-gear", "kids-toys", 4, "کالسکه، صندلی و شیشه شیر"),
  c("چراغ و روشنایی", "lighting", "home-kitchen", 1, "چراغ مطالعه و روشنایی"),
  c("برق و اتصالات", "electrical", "home-kitchen", 2, "محافظ برق، چندراهی و اتصالات"),
  c("شبکه و مودم", "network", "computers", 5, "مودم، روتر و اینترنت همراه"),
  c("چاپگر", "printers", "computers", 6, "پرینتر لیزری و جوهرافشان"),
  c("مبلمان اداری", "office-furniture", "home-kitchen", 5, "صندلی اداری، گیمینگ و میز"),
  c("ظروف و سرویس آشپزخانه", "cookware", "home-kitchen", 6, "قابلمه، سرویس قاشق و ظروف"),
  c("نظم‌دهی خانه", "home-organization", "home-kitchen", 7, "سطل زباله، جارو دستی و نظم‌دهنده"),
]

export const catalogTags: CatalogTag[] = [
  "سامسونگ", "شیائومی", "اپل", "انکر", "هدفون", "گوشی هوشمند", "۵G", "تبلت",
  "ساعت هوشمند", "پاوربانک", "شارژر", "لپ‌تاپ", "مانیتور", "گیمینگ", "کیبورد",
  "ماوس", "ذخیره‌سازی", "SSD", "هارد اکسترنال", "لوازم خانگی", "جاروبرقی",
  "تلویزیون", "تصفیه هوا", "آشپزخانه", "سرخ‌کن", "قهوه", "چای", "مخلوط‌کن",
  "غذاساز", "مراقبت پوست", "ضدآفتاب", "سرم", "مراقبت مو", "شامپو",
  "لوازم شخصی", "اصلاح", "سشوار", "سلامت", "ورزش", "کوهنوردی", "کفش ورزشی",
  "اسباب‌بازی", "لگو", "بازی فکری", "کودک", "روشنایی", "برق", "شبکه",
  "مودم", "چاپگر", "اداری", "ظروف", "نظم‌دهی", "اسپیکر", "پرفروش", "جدید", "پیشنهادی",
]

/**
 * Category-specific closing sentences. The per-product `hook` supplies the
 * distinguishing detail so descriptions do not repeat one fixed template.
 */
const DESCRIPTIONS: Record<string, (name: string, brand: string, hook: string) => string> = {
  smartphones: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این گوشی برای تماس، شبکه‌های اجتماعی، عکاسی و سرگرمی روزمره طراحی شده و ترکیبی متعادل از کیفیت ساخت، عملکرد پایدار و تجربه کاربری روان فراهم می‌کند.`,
  tablets: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این تبلت برای مطالعه، وب‌گردی، تماشای محتوا و کارهای سبک روزمره مناسب است و حمل آن در خانه و سفر آسان است.`,
  headphones: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای گوش دادن به موسیقی، پادکست و مکالمه در خانه، محل کار و سفر طراحی شده و استفاده روزانه را راحت‌تر می‌کند.`,
  smartwatches: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این پوشیدنی برای پایش فعالیت روزانه، مشاهده اعلان‌ها و مدیریت برنامه‌های روزمره بدون نیاز به گوشی مناسب است.`,
  "power-charging": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تأمین انرژی دستگاه‌های دیجیتال در خانه، محل کار و سفر طراحی شده و همراهی قابل اعتماد برای استفاده روزانه است.`,
  "digital-accessories": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تکمیل تجهیزات دیجیتال، پخش صدا و استفاده روزمره مناسب است و کار با دستگاه‌های شخصی را راحت‌تر می‌کند.`,
  laptops: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این لپ‌تاپ برای کارهای اداری، تحصیلی و روزمره طراحی شده و تعادلی میان عملکرد، کیفیت نمایشگر و قابلیت حمل ارائه می‌دهد.`,
  monitors: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این مانیتور برای کار اداری، مطالعه، تماشای محتوا و سرگرمی تصویری مناسب است و فضای کاری راحت‌تری ایجاد می‌کند.`,
  storage: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای نگهداری، انتقال و پشتیبان‌گیری از داده‌ها مناسب است و فضای ذخیره‌سازی قابل اعتمادی برای فایل‌های شخصی و کاری فراهم می‌کند.`,
  "computer-accessories": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای کار با کامپیوتر، افزایش راحتی و بهبود بهره‌وری در استفاده روزمره مناسب است.`,
  "kitchen-appliances": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این دستگاه برای پخت‌وپز روزمره و آماده‌سازی آسان‌تر غذا در آشپزخانه طراحی شده و کارهای تکراری را ساده‌تر می‌کند.`,
  "cleaning-laundry": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای نظافت و شست‌وشوی خانگی طراحی شده و نگهداری و منظم‌تر خانه را آسان‌تر می‌کند.`,
  "cooling-heating": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تأمین دمای مناسب و آسایش بیشتر در خانه در فصل‌های گرم و سرد مناسب است.`,
  "tv-audio": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تماشای فیلم، برنامه‌های تلویزیونی و تجربه صوتی بهتر در خانه مناسب است.`,
  "air-water-purifiers": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این دستگاه برای بهبود کیفیت هوا یا آب مصرفی در خانه طراحی شده و استفاده روزانه از آن آسان است.`,
  "skin-care": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای مراقبت روزانه از پوست و استفاده در روتین پوستی مناسب است و به حفظ نرمی و شادابی پوست کمک می‌کند.`,
  "hair-care": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای مراقبت و زیبایی مو در استفاده روزانه مناسب است و به داشتن موهایی تمیز و مرتب کمک می‌کند.`,
  "personal-care": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای رسیدگی شخصی و استفاده روزانه در خانه یا سفر طراحی شده و کارهای مراقبتی را راحت‌تر می‌کند.`,
  "health-devices": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این دستگاه برای پایش وضعیت سلامت در خانه و استفاده شخصی مناسب است و اطلاعات کاربردی در اختیار کاربر قرار می‌دهد.`,
  fitness: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تمرین‌های خانگی و برنامه ورزشی روزانه مناسب است و به حفظ تحرک و تناسب اندام کمک می‌کند.`,
  "ball-rackets": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تمرین و بازی در زمین و سالن ورزشی مناسب است و تجربه ورزشی راحت‌تری فراهم می‌کند.`,
  sportswear: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای فعالیت‌های ورزشی، پیاده‌روی و استفاده روزمره طراحی شده و راحتی پا و بدن را در اولویت قرار می‌دهد.`,
  camping: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای سفر، طبیعت‌گردی و کمپینگ مناسب است و همراهی کاربردی در فضای باز فراهم می‌کند.`,
  lego: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این ست برای بازی خلاقانه، ساخت‌وساز و پرورش مهارت‌های کودکانه مناسب است.`,
  "puzzles-games": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این بازی برای سرگرمی خانوادگی، تقویت تمرکز و گذراندن اوقات فراغت مناسب است.`,
  "dolls-toys": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این اسباب‌بازی برای بازی، سرگرمی و رشد تخیل کودکان مناسب است.`,
  "baby-gear": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای مراقبت، تغذیه و راحتی کودک در خانه و سفر طراحی شده است.`,
  lighting: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای روشنایی مطالعه، کار و فضاهای خانگی مناسب است و نور کافی و راحت‌تری فراهم می‌کند.`,
  electrical: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای تأمین ایمنی و اتصال آسان وسایل برقی در خانه یا محل کار مناسب است.`,
  network: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای راه‌اندازی و بهبود شبکه اینترنت خانگی یا اداری مناسب است و اتصال پایدارتری فراهم می‌کند.`,
  printers: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این چاپگر برای چاپ اسناد و تصاویر در خانه یا دفتر مناسب است و کارهای اداری روزمره را ساده‌تر می‌کند.`,
  "office-furniture": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای ایجاد فضای کاری راحت، منظم و حرفه‌ای در خانه یا دفتر مناسب است.`,
  cookware: (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای پخت‌وپز روزمره، سرو غذا و استفاده در آشپزخانه مناسب است و کار آشپزی را راحت‌تر می‌کند.`,
  "home-organization": (n, br, h) =>
    `${n} از ${br} با ${h} ارائه می‌شود. این محصول برای نظم‌دهی، نگهداری وسایل و استفاده آسان‌تر از فضای خانه مناسب است.`,
}

type ProductInput = Omit<
  CatalogProduct,
  "description" | "shortDescription" | "rating" | "ratingCount" | "status" | "isFeatured"
> & { hook: string; short: string; featured?: boolean }

const p = ({ hook, featured, short, ...rest }: ProductInput): CatalogProduct => ({
  ...rest,
  shortDescription: short,
  description:
    DESCRIPTIONS[rest.category]?.(rest.name, rest.brand, hook) ??
    `${rest.name} از ${rest.brand} با ${hook} ارائه می‌شود. این محصول برای استفاده روزمره طراحی شده و کیفیت ساخت مناسب و کارایی قابل اعتماد ارائه می‌کند.`,
  rating: 0,
  ratingCount: 0,
  status: "active",
  isFeatured: Boolean(featured),
})

const catalogProductPool: CatalogProduct[] = [
  /* ===== موبایل و تبلت ===== */
  p({ name: "گوشی موبایل سامسونگ Galaxy A15 ظرفیت ۱۲۸ گیگابایت", slug: "samsung-galaxy-a15-128", sku: "SAM-A15-128", brand: "Samsung", category: "smartphones", price: 8500000, discount: 8, stock: 26, short: "گوشی هوشمند سامسونگ با نمایشگر Super AMOLED و ظرفیت ۱۲۸ گیگابایت.", hook: "نمایشگر Super AMOLED و باتری ماندگار", tags: ["سامسونگ", "گوشی هوشمند", "پرفروش"], imageKey: "galaxy a15 128" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy A16 ظرفیت ۱۲۸ گیگابایت", slug: "samsung-galaxy-a16-128", sku: "SAM-A16-128", brand: "Samsung", category: "smartphones", price: 9800000, discount: 5, stock: 22, short: "گوشی هوشمند سامسونگ با نمایشگر بزرگ و ظرفیت ۱۲۸ گیگابایت.", hook: "نمایشگر بزرگ و طراحی باریک", tags: ["سامسونگ", "گوشی هوشمند", "جدید"], imageKey: "galaxy a16 128" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy A17 ظرفیت ۱۲۸ گیگابایت", slug: "samsung-galaxy-a17-128", sku: "SAM-A17-128", brand: "Samsung", category: "smartphones", price: 11200000, discount: 4, stock: 18, short: "گوشی هوشمند سامسونگ با نمایشگر Super AMOLED و ظرفیت ۱۲۸ گیگابایت.", hook: "نمایشگر Super AMOLED و دوربین سهگانه", tags: ["سامسونگ", "گوشی هوشمند", "جدید"], imageKey: "galaxy a17 128" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy A25 ظرفیت ۲۵۶ گیگابایت", slug: "samsung-galaxy-a25-256", sku: "SAM-A25-256", brand: "Samsung", category: "smartphones", price: 12500000, discount: 7, stock: 15, short: "گوشی هوشمند سامسونگ با نمایشگر Super AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر Super AMOLED و باتری ۵۰۰۰ میلیآمپری", tags: ["سامسونگ", "گوشی هوشمند", "۵G"], imageKey: "galaxy a25 256" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy A35 ظرفیت ۲۵۶ گیگابایت", slug: "samsung-galaxy-a35-256", sku: "SAM-A35-256", brand: "Samsung", category: "smartphones", price: 16900000, discount: 9, stock: 14, short: "گوشی هوشمند ۵G سامسونگ با نمایشگر Super AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر Super AMOLED و دوربین سهگانه ۵۰ مگاپیکسلی", tags: ["سامسونگ", "گوشی هوشمند", "۵G"], imageKey: "galaxy a35 256" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy A55 ظرفیت ۲۵۶ گیگابایت", slug: "samsung-galaxy-a55-256", sku: "SAM-A55-256", brand: "Samsung", category: "smartphones", price: 19900000, discount: 10, stock: 20, short: "گوشی هوشمند ۵G سامسونگ با بدنه فلزی، نمایشگر Super AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "بدنه فلزی و نمایشگر Super AMOLED", tags: ["سامسونگ", "گوشی هوشمند", "۵G", "پرفروش"], imageKey: "galaxy a55 256", variants: [{ suffix: "NAVY", color: "سرمه‌ای", stock: 4 }, { suffix: "ICE", color: "آبی یخی", stock: 3 }, { suffix: "LILAC", color: "یاسی", stock: 3 }, { suffix: "LEMON", color: "لیمویی", stock: 2 }] }),
  p({ name: "گوشی موبایل سامسونگ Galaxy S24 FE ظرفیت ۲۵۶ گیگابایت", slug: "samsung-galaxy-s24-fe-256", sku: "SAM-S24FE-256", brand: "Samsung", category: "smartphones", price: 32000000, discount: 6, stock: 11, short: "گوشی هوشمند ۵G سامسونگ با نمایشگر AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر AMOLED و قابلیتهای هوش مصنوعی", tags: ["سامسونگ", "گوشی هوشمند", "۵G", "پیشنهادی"], imageKey: "galaxy s24 fe 256" }),
  p({ name: "گوشی موبایل سامسونگ Galaxy S25 ظرفیت ۲۵۶ گیگابایت", slug: "samsung-galaxy-s25-256", sku: "SAM-S25-256", brand: "Samsung", category: "smartphones", price: 56000000, discount: 5, stock: 9, short: "گوشی هوشمند پرچمدار سامسونگ با نمایشگر AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "طراحی جمع‌وجور و عملکرد پرچمدار", tags: ["سامسونگ", "گوشی هوشمند", "۵G", "پیشنهادی"], imageKey: "galaxy s25 256", featured: true, variants: [{ suffix: "BLUE", color: "آبی یخی", stock: 2 }, { suffix: "MINT", color: "نعنایی", stock: 2 }, { suffix: "NAVY", color: "سرمه‌ای", stock: 2 }, { suffix: "SILVER", color: "نقره‌ای", stock: 1 }] }),
  p({ name: "گوشی موبایل شیائومی Redmi Note 13 ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-redmi-note-13-256", sku: "XIA-RN13-256", brand: "Xiaomi", category: "smartphones", price: 7900000, discount: 12, stock: 30, short: "گوشی هوشمند شیائومی با نمایشگر AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر AMOLED و دوربین ۱۰۸ مگاپیکسلی", tags: ["شیائومی", "گوشی هوشمند", "پرفروش"], imageKey: "redmi note 13 256" }),
  p({ name: "گوشی موبایل شیائومی Redmi Note 13 Pro ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-redmi-note-13-pro-256", sku: "XIA-RN13P-256", brand: "Xiaomi", category: "smartphones", price: 9900000, discount: 10, stock: 21, short: "گوشی هوشمند شیائومی با دوربین ۲۰۰ مگاپیکسلی و ظرفیت ۲۵۶ گیگابایت.", hook: "دوربین ۲۰۰ مگاپیکسلی و شارژ سریع", tags: ["شیائومی", "گوشی هوشمند", "۵G"], imageKey: "redmi note 13 pro 256" }),
  p({ name: "گوشی موبایل شیائومی Redmi Note 14 ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-redmi-note-14-256", sku: "XIA-RN14-256", brand: "Xiaomi", category: "smartphones", price: 9200000, discount: 8, stock: 24, short: "گوشی هوشمند شیائومی با نمایشگر AMOLED و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر AMOLED و باتری پرظرفیت", tags: ["شیائومی", "گوشی هوشمند", "جدید"], imageKey: "redmi note 14 256" }),
  p({ name: "گوشی موبایل شیائومی Redmi Note 14 Pro ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-redmi-note-14-pro-256", sku: "XIA-RN14P-256", brand: "Xiaomi", category: "smartphones", price: 12500000, discount: 7, stock: 16, short: "گوشی هوشمند ۵G شیائومی با دوربین ۲۰۰ مگاپیکسلی و ظرفیت ۲۵۶ گیگابایت.", hook: "دوربین ۲۰۰ مگاپیکسلی و بدنه مقاوم", tags: ["شیائومی", "گوشی هوشمند", "۵G", "جدید"], imageKey: "redmi note 14 pro 256", variants: [{ suffix: "BLACK", color: "مشکی", stock: 4 }, { suffix: "BLUE", color: "آبی اقیانوسی", stock: 3 }, { suffix: "PURPLE", color: "بنفش", stock: 2 }] }),
  p({ name: "گوشی موبایل شیائومی Poco X6 Pro ظرفیت ۵۱۲ گیگابایت", slug: "xiaomi-poco-x6-pro-512", sku: "XIA-PX6P-512", brand: "Xiaomi", category: "smartphones", price: 14500000, discount: 9, stock: 13, short: "گوشی هوشمند ۵G پوکو با نمایشگر AMOLED و ظرفیت ۵۱۲ گیگابایت.", hook: "عملکرد قدرتمند برای بازی و کار روزمره", tags: ["شیائومی", "گوشی هوشمند", "۵G", "گیمینگ"], imageKey: "poco x6 pro 512" }),
  p({ name: "گوشی موبایل شیائومی Poco X7 Pro ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-poco-x7-pro-256", sku: "XIA-PX7P-256", brand: "Xiaomi", category: "smartphones", price: 17500000, discount: 6, stock: 12, short: "گوشی هوشمند ۵G پوکو با باتری پرظرفیت و ظرفیت ۲۵۶ گیگابایت.", hook: "باتری پرظرفیت و عملکرد روان", tags: ["شیائومی", "گوشی هوشمند", "۵G", "جدید"], imageKey: "poco x7 pro 256" }),
  p({ name: "گوشی موبایل شیائومی Redmi 14C ظرفیت ۲۵۶ گیگابایت", slug: "xiaomi-redmi-14c-256", sku: "XIA-R14C-256", brand: "Xiaomi", category: "smartphones", price: 6200000, discount: 11, stock: 28, short: "گوشی هوشمند اقتصادی شیائومی با نمایشگر بزرگ و ظرفیت ۲۵۶ گیگابایت.", hook: "نمایشگر بزرگ و باتری ماندگار", tags: ["شیائومی", "گوشی هوشمند", "پرفروش"], imageKey: "redmi 14c 256" }),
  p({ name: "گوشی موبایل اپل iPhone 13 ظرفیت ۱۲۸ گیگابایت", slug: "apple-iphone-13-128", sku: "APL-IP13-128", brand: "Apple", category: "smartphones", price: 36000000, discount: 4, stock: 8, short: "گوشی هوشمند اپل با نمایشگر OLED و ظرفیت ۱۲۸ گیگابایت.", hook: "نمایشگر OLED و پردازنده A15 Bionic", tags: ["اپل", "گوشی هوشمند", "۵G"], imageKey: "iphone 13 128" }),
  p({ name: "گوشی موبایل اپل iPhone 14 ظرفیت ۱۲۸ گیگابایت", slug: "apple-iphone-14-128", sku: "APL-IP14-128", brand: "Apple", category: "smartphones", price: 43000000, discount: 3, stock: 7, short: "گوشی هوشمند اپل با نمایشگر OLED و ظرفیت ۱۲۸ گیگابایت.", hook: "نمایشگر OLED و دوربین بهبودیافته", tags: ["اپل", "گوشی هوشمند", "۵G"], imageKey: "iphone 14 128" }),
  p({ name: "گوشی موبایل اپل iPhone 15 ظرفیت ۱۲۸ گیگابایت", slug: "apple-iphone-15-128", sku: "APL-IP15-128", brand: "Apple", category: "smartphones", price: 56000000, discount: 4, stock: 10, short: "گوشی هوشمند اپل با درگاه USB-C و ظرفیت ۱۲۸ گیگابایت.", hook: "درگاه USB-C و طراحی سبک", tags: ["اپل", "گوشی هوشمند", "۵G", "پیشنهادی"], imageKey: "iphone 15 128", featured: true, variants: [{ suffix: "BLACK", color: "مشکی", stock: 2 }, { suffix: "BLUE", color: "آبی", stock: 2 }, { suffix: "GREEN", color: "سبز", stock: 1 }, { suffix: "YELLOW", color: "زرد", stock: 1 }, { suffix: "PINK", color: "صورتی", stock: 2 }] }),
  p({ name: "تبلت شیائومی Redmi Pad SE", slug: "xiaomi-redmi-pad-se", sku: "XIA-RPADSE", brand: "Xiaomi", category: "tablets", price: 8500000, discount: 7, stock: 19, short: "تبلت شیائومی با نمایشگر ۱۱ اینچی و طراحی سبک.", hook: "نمایشگر ۱۱ اینچی و باتری مناسب", tags: ["شیائومی", "تبلت", "پرفروش"], imageKey: "redmi pad se" }),
  p({ name: "تبلت سامسونگ Galaxy Tab A9+", slug: "samsung-galaxy-tab-a9-plus", sku: "SAM-TABA9P", brand: "Samsung", category: "tablets", price: 9500000, discount: 6, stock: 17, short: "تبلت سامسونگ با نمایشگر ۱۱ اینچی و طراحی باریک.", hook: "نمایشگر ۱۱ اینچی و قابلیت چندوظیفگی", tags: ["سامسونگ", "تبلت", "پیشنهادی"], imageKey: "galaxy tab a9 plus" }),

  /* ===== کالای دیجیتال ===== */
  p({ name: "هدفون بی‌سیم Anker Soundcore R50i", slug: "anker-soundcore-r50i", sku: "ANK-R50I", brand: "Anker", category: "headphones", price: 1250000, discount: 10, stock: 35, short: "هندزفری بی‌سیم انکر با طراحی درون‌گوشی و باتری مناسب.", hook: "طراحی سبک و باتری مناسب برای استفاده روزانه", tags: ["انکر", "هدفون", "پرفروش"], imageKey: "soundcore r50i" }),
  p({ name: "هدفون بی‌سیم Anker Soundcore R50i NC", slug: "anker-soundcore-r50i-nc", sku: "ANK-R50INC", brand: "Anker", category: "headphones", price: 1650000, discount: 8, stock: 24, short: "هندزفری بی‌سیم انکر با حذف نویز فعال.", hook: "حذف نویز فعال و مکالمه واضح", tags: ["انکر", "هدفون", "جدید"], imageKey: "r50i nc" }),
  p({ name: "هدفون بی‌سیم Anker Soundcore Life Q30", slug: "anker-soundcore-life-q30", sku: "ANK-Q30", brand: "Anker", category: "headphones", price: 3400000, discount: 12, stock: 18, short: "هدفون دورگوشی انکر با حذف نویز فعال و باتری بادوام.", hook: "حذف نویز فعال و باتری بادوام", tags: ["انکر", "هدفون", "پیشنهادی"], imageKey: "soundcore life q30", featured: true }),
  p({ name: "هندزفری بی‌سیم QCY T13", slug: "qcy-t13", sku: "QCY-T13", brand: "QCY", category: "headphones", price: 950000, discount: 15, stock: 40, short: "هندزفری بی‌سیم QCY با طراحی جمع‌وجور و باتری مناسب.", hook: "طراحی جمع‌وجور و اتصال پایدار", tags: ["هدفون", "پرفروش"], imageKey: "qcy t13" }),
  p({ name: "هندزفری بی‌سیم QCY T13 ANC", slug: "qcy-t13-anc", sku: "QCY-T13ANC", brand: "QCY", category: "headphones", price: 1250000, discount: 12, stock: 26, short: "هندزفری بی‌سیم QCY با حذف نویز فعال.", hook: "حذف نویز فعال و مکالمه واضح", tags: ["هدفون", "جدید"], imageKey: "t13 anc" }),
  p({ name: "هندزفری بی‌سیم QCY T13X", slug: "qcy-t13x", sku: "QCY-T13X", brand: "QCY", category: "headphones", price: 1100000, discount: 10, stock: 22, short: "هندزفری بی‌سیم QCY با طراحی سبک و باتری مناسب.", hook: "طراحی سبک و استفاده راحت", tags: ["هدفون"], imageKey: "qcy t13x" }),
  p({ name: "هندزفری بی‌سیم QCY HT05", slug: "qcy-ht05", sku: "QCY-HT05", brand: "QCY", category: "headphones", price: 1850000, discount: 9, stock: 16, short: "هندزفری بی‌سیم QCY با حذف نویز و طراحی درون‌گوشی.", hook: "حذف نویز و کیفیت صدای متعادل", tags: ["هدفون", "پیشنهادی"], imageKey: "qcy ht05" }),
  p({ name: "هدفون بی‌سیم اپل AirPods Pro 2", slug: "apple-airpods-pro-2", sku: "APL-APP2", brand: "Apple", category: "headphones", price: 12500000, discount: 5, stock: 12, short: "هدفون بی‌سیم اپل با حذف نویز فعال و اتصال به اکوسیستم اپل.", hook: "حذف نویز فعال و اتصال روان به آیفون", tags: ["اپل", "هدفون", "پیشنهادی"], imageKey: "airpods pro 2" }),
  p({ name: "هدفون بی‌سیم سامسونگ Galaxy Buds FE", slug: "samsung-galaxy-buds-fe", sku: "SAM-BUDSFE", brand: "Samsung", category: "headphones", price: 3600000, discount: 8, stock: 20, short: "هدفون بی‌سیم سامسونگ با حذف نویز فعال.", hook: "حذف نویز فعال و طراحی سبک", tags: ["سامسونگ", "هدفون"], imageKey: "galaxy buds fe" }),
  p({ name: "ساعت هوشمند سامسونگ Galaxy Watch 6", slug: "samsung-galaxy-watch-6", sku: "SAM-WATCH6", brand: "Samsung", category: "smartwatches", price: 8500000, discount: 10, stock: 14, short: "ساعت هوشمند سامسونگ با نمایشگر AMOLED و پایش سلامت.", hook: "نمایشگر AMOLED و پایش سلامت", tags: ["سامسونگ", "ساعت هوشمند"], imageKey: "galaxy watch 6" }),
  p({ name: "ساعت هوشمند سامسونگ Galaxy Watch 7", slug: "samsung-galaxy-watch-7", sku: "SAM-WATCH7", brand: "Samsung", category: "smartwatches", price: 12500000, discount: 7, stock: 10, short: "ساعت هوشمند سامسونگ با نمایشگر AMOLED و قابلیت‌های سلامت پیشرفته.", hook: "پایش سلامت پیشرفته و طراحی روزمره", tags: ["سامسونگ", "ساعت هوشمند", "جدید"], imageKey: "galaxy watch 7" }),
  p({ name: "ساعت هوشمند شیائومی Redmi Watch 4", slug: "xiaomi-redmi-watch-4", sku: "XIA-RW4", brand: "Xiaomi", category: "smartwatches", price: 3200000, discount: 11, stock: 23, short: "ساعت هوشمند شیائومی با نمایشگر AMOLED و باتری بادوام.", hook: "نمایشگر AMOLED و باتری بادوام", tags: ["شیائومی", "ساعت هوشمند", "پرفروش"], imageKey: "redmi watch 4" }),
  p({ name: "ساعت هوشمند شیائومی Redmi Watch 5 Active", slug: "xiaomi-redmi-watch-5-active", sku: "XIA-RW5A", brand: "Xiaomi", category: "smartwatches", price: 1950000, discount: 9, stock: 27, short: "ساعت هوشمند شیائومی با نمایشگر بزرگ و باتری مناسب.", hook: "نمایشگر بزرگ و استفاده آسان", tags: ["شیائومی", "ساعت هوشمند"], imageKey: "redmi watch 5 active" }),
  p({ name: "مچ‌بند هوشمند شیائومی Smart Band 9", slug: "xiaomi-smart-band-9", sku: "XIA-BAND9", brand: "Xiaomi", category: "smartwatches", price: 1650000, discount: 10, stock: 32, short: "مچ‌بند هوشمند شیائومی با نمایشگر AMOLED و پایش فعالیت.", hook: "نمایشگر AMOLED و پایش فعالیت روزانه", tags: ["شیائومی", "ساعت هوشمند", "پرفروش"], imageKey: "smart band 9" }),
  p({ name: "پاوربانک انکر A1257 ظرفیت ۱۰۰۰۰ میلی‌آمپر ساعت", slug: "anker-a1257-10000", sku: "ANK-A1257", brand: "Anker", category: "power-charging", price: 2900000, discount: 8, stock: 21, short: "پاوربانک انکر با ظرفیت ۱۰۰۰۰ میلی‌آمپر ساعت و شارژ سریع.", hook: "ظرفیت مناسب و شارژ سریع", tags: ["انکر", "پاوربانک"], imageKey: "a1257" }),
  p({ name: "پاوربانک شیائومی Redmi ظرفیت ۲۰۰۰۰ میلی‌آمپر ساعت", slug: "xiaomi-redmi-power-bank-20000", sku: "XIA-PB20K", brand: "Xiaomi", category: "power-charging", price: 2200000, discount: 12, stock: 29, short: "پاوربانک شیائومی با ظرفیت ۲۰۰۰۰ میلی‌آمپر ساعت.", hook: "ظرفیت بالا و طراحی مقاوم", tags: ["شیائومی", "پاوربانک", "پرفروش"], imageKey: "redmi power bank 20000" }),
  p({ name: "شارژر دیواری سامسونگ EP-T2510", slug: "samsung-ep-t2510", sku: "SAM-EPT2510", brand: "Samsung", category: "power-charging", price: 1450000, discount: 5, stock: 25, short: "شارژر دیواری سامسونگ با درگاه USB-C.", hook: "شارژ سریع و طراحی جمع‌وجور", tags: ["سامسونگ", "شارژر"], imageKey: "ep-t2510" }),
  p({ name: "شارژر دیواری انکر 323 Charger", slug: "anker-323-charger", sku: "ANK-323", brand: "Anker", category: "power-charging", price: 1850000, discount: 7, stock: 18, short: "شارژر دیواری انکر با دو درگاه و طراحی فشرده.", hook: "دو درگاه شارژ و طراحی فشرده", tags: ["انکر", "شارژر"], imageKey: "anker 323 charger" }),
  p({ name: "کابل انکر PowerLine III USB-C", slug: "anker-powerline-iii-usb-c", sku: "ANK-PL3C", brand: "Anker", category: "power-charging", price: 650000, discount: 10, stock: 40, short: "کابل USB-C انکر با ساختار مقاوم و طول مناسب.", hook: "ساختار مقاوم و انتقال پایدار", tags: ["انکر", "شارژر"], imageKey: "powerline iii" }),
  p({ name: "اسپیکر بلوتوثی JBL مدل Flip 6 Martin Garrix Edition", slug: "jbl-flip-6", sku: "JBL-FLIP6", brand: "JBL", category: "digital-accessories", price: 4200000, discount: 9, stock: 15, short: "اسپیکر بلوتوثی JBL نسخه Martin Garrix با صدای قدرتمند و طراحی قابل حمل.", hook: "نسخه ویژه Martin Garrix با صدای قدرتمند", tags: ["اسپیکر", "پیشنهادی"], imageKey: "jbl flip 6" }),

  /* ===== کامپیوتر و تجهیزات ===== */
  p({ name: "لپ‌تاپ ۱۵.۶ اینچی ایسوس VivoBook 15 X1504", slug: "asus-vivobook-15-x1504", sku: "ASU-X1504", brand: "ASUS", category: "laptops", price: 38000000, discount: 6, stock: 9, short: "لپ‌تاپ ۱۵.۶ اینچی ایسوس برای کارهای اداری و روزمره.", hook: "نمایشگر ۱۵.۶ اینچی و طراحی قابل حمل", tags: ["لپ‌تاپ", "پیشنهادی"], imageKey: "vivobook 15 x1504" }),
  p({ name: "لپ‌تاپ ۱۶ اینچی ایسوس VivoBook 16 X1605", slug: "asus-vivobook-16-x1605", sku: "ASU-X1605", brand: "ASUS", category: "laptops", price: 45000000, discount: 5, stock: 7, short: "لپ‌تاپ ۱۶ اینچی ایسوس با نمایشگر بزرگ برای کار و مطالعه.", hook: "نمایشگر ۱۶ اینچی و عملکرد روزمره", tags: ["لپ‌تاپ"], imageKey: "vivobook 16 x1605" }),
  p({ name: "لپ‌تاپ گیمینگ ایسوس TUF Gaming F15", slug: "asus-tuf-gaming-f15", sku: "ASU-TUFF15", brand: "ASUS", category: "laptops", price: 62000000, discount: 7, stock: 6, short: "لپ‌تاپ گیمینگ ایسوس با بدنه مقاوم و عملکرد مناسب بازی.", hook: "بدنه مقاوم و عملکرد مناسب گیمینگ", tags: ["لپ‌تاپ", "گیمینگ"], imageKey: "tuf gaming f15" }),
  p({ name: "لپ‌تاپ گیمینگ ایسوس ROG Strix G16", slug: "asus-rog-strix-g16", sku: "ASU-G16", brand: "ASUS", category: "laptops", price: 115000000, discount: 5, stock: 4, short: "لپ‌تاپ گیمینگ ایسوس با نمایشگر ۱۶ اینچی و عملکرد قدرتمند.", hook: "نمایشگر ۱۶ اینچی و عملکرد قدرتمند", tags: ["لپ‌تاپ", "گیمینگ", "پیشنهادی"], imageKey: "rog strix g16", featured: true }),
  p({ name: "لپ‌تاپ لنوو IdeaPad Slim 3", slug: "lenovo-ideapad-slim-3", sku: "LEN-SLIM3", brand: "Lenovo", category: "laptops", price: 32000000, discount: 8, stock: 10, short: "لپ‌تاپ باریک لنوو برای کارهای اداری و دانشجویی.", hook: "طراحی باریک و استفاده روزمره", tags: ["لپ‌تاپ", "پرفروش"], imageKey: "ideapad slim 3" }),
  p({ name: "لپ‌تاپ لنوو IdeaPad Slim 5", slug: "lenovo-ideapad-slim-5", sku: "LEN-SLIM5", brand: "Lenovo", category: "laptops", price: 42000000, discount: 6, stock: 8, short: "لپ‌تاپ باریک لنوو با نمایشگر مناسب کار و سرگرمی.", hook: "نمایشگر مناسب و طراحی سبک", tags: ["لپ‌تاپ"], imageKey: "ideapad slim 5" }),
  p({ name: "لپ‌تاپ گیمینگ لنوو LOQ 15", slug: "lenovo-loq-15", sku: "LEN-LOQ15", brand: "Lenovo", category: "laptops", price: 58000000, discount: 7, stock: 5, short: "لپ‌تاپ گیمینگ لنوو با نمایشگر ۱۵.۶ اینچی.", hook: "عملکرد گیمینگ و طراحی کاربردی", tags: ["لپ‌تاپ", "گیمینگ"], imageKey: "loq 15" }),
  p({ name: "لپ‌تاپ گیمینگ لنوو Legion 5", slug: "lenovo-legion-5", sku: "LEN-LEGION5", brand: "Lenovo", category: "laptops", price: 88000000, discount: 5, stock: 4, short: "لپ‌تاپ گیمینگ لنوو با عملکرد قدرتمند و نمایشگر روان.", hook: "عملکرد قدرتمند و نمایشگر روان", tags: ["لپ‌تاپ", "گیمینگ", "پیشنهادی"], imageKey: "legion 5" }),
  p({ name: "لپ‌تاپ ۱۵.۶ اینچی اچ‌پی HP 15s", slug: "hp-15s", sku: "HP-15S", brand: "HP", category: "laptops", price: 30000000, discount: 9, stock: 12, short: "لپ‌تاپ ۱۵.۶ اینچی اچ‌پی برای کارهای روزمره.", hook: "نمایشگر ۱۵.۶ اینچی و قیمت مناسب", tags: ["لپ‌تاپ", "پرفروش"], imageKey: "hp 15s" }),
  p({ name: "لپ‌تاپ گیمینگ اچ‌پی HP Victus 15", slug: "hp-victus-15", sku: "HP-VICTUS15", brand: "HP", category: "laptops", price: 55000000, discount: 6, stock: 6, short: "لپ‌تاپ گیمینگ اچ‌پی با نمایشگر ۱۵.۶ اینچی.", hook: "عملکرد گیمینگ و طراحی ساده", tags: ["لپ‌تاپ", "گیمینگ"], imageKey: "victus 15" }),
  p({ name: "مانیتور ۲۴ اینچی ال‌جی 24MP400", slug: "lg-24mp400", sku: "LG-24MP400", brand: "LG", category: "monitors", price: 7500000, discount: 8, stock: 13, short: "مانیتور ۲۴ اینچی ال‌جی با نمایشگر Full HD.", hook: "نمایشگر Full HD و طراحی باریک", tags: ["مانیتور", "پرفروش"], imageKey: "24mp400" }),
  p({ name: "مانیتور سامسونگ Essential Monitor S3", slug: "samsung-essential-monitor-s3", sku: "SAM-S3", brand: "Samsung", category: "monitors", price: 8200000, discount: 7, stock: 11, short: "مانیتور سامسونگ با نمایشگر Full HD و طراحی مینیمال.", hook: "نمایشگر Full HD و طراحی مینیمال", tags: ["سامسونگ", "مانیتور"], imageKey: "essential monitor s3" }),
  p({ name: "مانیتور گیمینگ ۲۴ اینچی ایسوس TUF Gaming VG249Q1A", slug: "asus-tuf-vg249q1a", sku: "ASU-VG249Q1A", brand: "ASUS", category: "monitors", price: 11500000, discount: 6, stock: 8, short: "مانیتور گیمینگ ۲۴ اینچی ایسوس با نرخ نوسازی بالا.", hook: "نرخ نوسازی بالا و مناسب گیمینگ", tags: ["مانیتور", "گیمینگ", "پیشنهادی"], imageKey: "vg249q1a" }),
  p({ name: "کیبورد لاجیتک K120", slug: "logitech-k120", sku: "LOG-K120", brand: "Logitech", category: "computer-accessories", price: 850000, discount: 5, stock: 30, short: "کیبورد سیمی لاجیتک با طراحی ساده و مقاوم.", hook: "طراحی ساده و تایپ راحت", tags: ["کیبورد", "پرفروش"], imageKey: "k120" }),
  p({ name: "کیبورد بی‌سیم لاجیتک K380", slug: "logitech-k380", sku: "LOG-K380", brand: "Logitech", category: "computer-accessories", price: 2200000, discount: 8, stock: 17, short: "کیبورد بی‌سیم لاجیتک با طراحی جمع‌وجور و اتصال چنددستگاهی.", hook: "اتصال چنددستگاهی و طراحی جمع‌وجور", tags: ["کیبورد", "پیشنهادی"], imageKey: "k380" }),
  p({ name: "ماوس بی‌سیم لاجیتک M185", slug: "logitech-m185", sku: "LOG-M185", brand: "Logitech", category: "computer-accessories", price: 950000, discount: 6, stock: 34, short: "ماوس بی‌سیم لاجیتک با طراحی ارگونومیک و استفاده آسان.", hook: "طراحی ارگونومیک و اتصال بی‌سیم", tags: ["ماوس", "پرفروش"], imageKey: "m185" }),
  p({ name: "ماوس گیمینگ لاجیتک G102", slug: "logitech-g102", sku: "LOG-G102", brand: "Logitech", category: "computer-accessories", price: 1800000, discount: 9, stock: 21, short: "ماوس گیمینگ لاجیتک با سنسور دقیق و طراحی سبک.", hook: "سنسور دقیق و طراحی سبک", tags: ["ماوس", "گیمینگ"], imageKey: "g102" }),
  p({ name: "حافظه SSD سامسونگ 980 ظرفیت ۱ ترابایت", slug: "samsung-980-ssd-1tb", sku: "SAM-980-1TB", brand: "Samsung", category: "storage", price: 5800000, discount: 6, stock: 15, short: "حافظه SSD سامسونگ با ظرفیت ۱ ترابایت و سرعت بالا.", hook: "سرعت بالا و ظرفیت ۱ ترابایت", tags: ["ذخیره‌سازی", "SSD", "پیشنهادی"], imageKey: "980 1tb" }),
  p({ name: "حافظه SSD وسترن دیجیتال Blue SN580 ظرفیت ۱ ترابایت", slug: "wd-blue-sn580-1tb", sku: "WD-SN580-1TB", brand: "Western Digital", category: "storage", price: 5200000, discount: 7, stock: 14, short: "حافظه SSD وسترن دیجیتال با ظرفیت ۱ ترابایت.", hook: "عملکرد سریع و ظرفیت مناسب", tags: ["ذخیره‌سازی", "SSD"], imageKey: "sn580" }),
  p({ name: "هارد اکسترنال وسترن دیجیتال My Passport ظرفیت ۲ ترابایت", slug: "wd-my-passport-2tb", sku: "WD-MYPASS-2TB", brand: "Western Digital", category: "storage", price: 6500000, discount: 8, stock: 13, short: "هارد اکسترنال وسترن دیجیتال با ظرفیت ۲ ترابایت.", hook: "ظرفیت ۲ ترابایت و حمل آسان", tags: ["ذخیره‌سازی", "هارد اکسترنال", "پرفروش"], imageKey: "my passport 2tb" }),

  /* ===== لوازم خانگی ===== */
  p({ name: "جاروبرقی پارس خزر مدل VC-2200W", slug: "pars-khazar-vc-2200w", sku: "PK-VC2200W", brand: "Pars Khazar", category: "cleaning-laundry", price: 8500000, discount: 8, stock: 12, short: "جاروبرقی پارس خزر با قدرت مکش مناسب و مخزن بزرگ.", hook: "قدرت مکش مناسب و مخزن بزرگ", tags: ["لوازم خانگی", "جاروبرقی", "پرفروش"], imageKey: "vc 2200w" }),
  p({ name: "جاروبرقی ال‌جی مدل VK5320", slug: "lg-vk5320", sku: "LG-VK5320", brand: "LG", category: "cleaning-laundry", price: 9500000, discount: 7, stock: 10, short: "جاروبرقی ال‌جی با طراحی کاربردی و فیلتر مناسب.", hook: "طراحی کاربردی و فیلتر مناسب", tags: ["لوازم خانگی", "جاروبرقی"], imageKey: "vk5320" }),
  p({ name: "جاروبرقی فیلیپس مدل FC9170", slug: "philips-fc9170", sku: "PHI-FC9170", brand: "Philips", category: "cleaning-laundry", price: 7800000, discount: 9, stock: 14, short: "جاروبرقی فیلیپس با مخزن بزرگ و استفاده آسان.", hook: "مخزن بزرگ و استفاده آسان", tags: ["لوازم خانگی", "جاروبرقی"], imageKey: "fc9170" }),
  p({ name: "جارو شارژی شیائومی مدل G10", slug: "xiaomi-g10", sku: "XIA-G10", brand: "Xiaomi", category: "cleaning-laundry", price: 12500000, discount: 6, stock: 9, short: "جارو شارژی شیائومی با طراحی سبک و مکش مناسب.", hook: "طراحی سبک و مکش مناسب", tags: ["شیائومی", "جاروبرقی", "پیشنهادی"], imageKey: "xiaomi g10" }),
  p({ name: "جارو رباتیک شیائومی مدل S10", slug: "xiaomi-s10", sku: "XIA-S10", brand: "Xiaomi", category: "cleaning-laundry", price: 18000000, discount: 5, stock: 7, short: "جارو رباتیک شیائومی با نظافت خودکار و کنترل از راه دور.", hook: "نظافت خودکار و کنترل از راه دور", tags: ["شیائومی", "جاروبرقی", "پیشنهادی"], imageKey: "xiaomi s10" }),
  p({ name: "تلویزیون ال‌جی مدل ۵۵UR8000", slug: "lg-55ur8000", sku: "LG-55UR8000", brand: "LG", category: "tv-audio", price: 22000000, discount: 8, stock: 8, short: "تلویزیون ۵۵ اینچی ال‌جی با نمایشگر 4K.", hook: "نمایشگر 4K و طراحی باریک", tags: ["تلویزیون", "لوازم خانگی"], imageKey: "55ur8000" }),
  p({ name: "تلویزیون سامسونگ مدل ۵۵CU7000", slug: "samsung-55cu7000", sku: "SAM-55CU7000", brand: "Samsung", category: "tv-audio", price: 21000000, discount: 9, stock: 9, short: "تلویزیون ۵۵ اینچی سامسونگ با نمایشگر 4K.", hook: "نمایشگر 4K و تصویر روان", tags: ["سامسونگ", "تلویزیون"], imageKey: "55cu7000" }),
  p({ name: "تلویزیون ایکس‌ویژن مدل ۴۳XY700", slug: "xvision-43xy700", sku: "XV-43XY700", brand: "Xvision", category: "tv-audio", price: 12000000, discount: 10, stock: 11, short: "تلویزیون ۴۳ اینچی ایکس‌ویژن با نمایشگر Full HD.", hook: "نمایشگر Full HD و قیمت مناسب", tags: ["تلویزیون"], imageKey: "43xy700" }),
  p({ name: "تلویزیون اسنوا مدل SSD-50SK700UD", slug: "snowa-ssd-50sk700ud", sku: "SNO-50SK700", brand: "Snowa", category: "tv-audio", price: 18000000, discount: 7, stock: 6, short: "تلویزیون ۵۰ اینچی اسنوا با نمایشگر 4K.", hook: "نمایشگر 4K و طراحی مدرن", tags: ["تلویزیون", "لوازم خانگی"], imageKey: "50sk700" }),
  p({ name: "تصفیه هوا شیائومی مدل 4 Lite", slug: "xiaomi-air-purifier-4-lite", sku: "XIA-AP4L", brand: "Xiaomi", category: "air-water-purifiers", price: 9500000, discount: 7, stock: 12, short: "تصفیه هوای شیائومی با فیلتر HEPA و طراحی جمع‌وجور.", hook: "فیلتر HEPA و طراحی جمع‌وجور", tags: ["شیائومی", "تصفیه هوا"], imageKey: "4 lite" }),
  p({ name: "تصفیه هوا فیلیپس مدل AC1715", slug: "philips-ac1715", sku: "PHI-AC1715", brand: "Philips", category: "air-water-purifiers", price: 12500000, discount: 6, stock: 9, short: "تصفیه هوای فیلیپس با فیلتر چندلایه و مصرف کم.", hook: "فیلتر چندلایه و مصرف کم", tags: ["تصفیه هوا"], imageKey: "ac1715" }),
  p({ name: "ماشین لباسشویی ال‌جی مدل F4V5", slug: "lg-f4v5", sku: "LG-F4V5", brand: "LG", category: "cleaning-laundry", price: 32000000, discount: 6, stock: 5, short: "ماشین لباسشویی ال‌جی با ظرفیت مناسب خانواده.", hook: "شست‌وشوی مؤثر و مصرف بهینه", tags: ["لوازم خانگی", "پیشنهادی"], imageKey: "f4v5" }),
  p({ name: "ماشین لباسشویی سامسونگ مدل WW80", slug: "samsung-ww80", sku: "SAM-WW80", brand: "Samsung", category: "cleaning-laundry", price: 30000000, discount: 7, stock: 6, short: "ماشین لباسشویی سامسونگ با برنامه‌های متنوع شست‌وشو.", hook: "برنامه‌های متنوع و شست‌وشوی دقیق", tags: ["سامسونگ", "لوازم خانگی"], imageKey: "ww80" }),
  p({ name: "اتو بخار فیلیپس مدل DST5040", slug: "philips-dst5040", sku: "PHI-DST5040", brand: "Philips", category: "cleaning-laundry", price: 2200000, discount: 8, stock: 20, short: "اتو بخار فیلیپس با کفی سرامیکی و بخار پرقدرت.", hook: "کفی سرامیکی و بخار پرقدرت", tags: ["لوازم خانگی"], imageKey: "dst5040" }),
  p({ name: "اتو بخار تفال مدل FV5718", slug: "tefal-fv5718", sku: "TEF-FV5718", brand: "Tefal", category: "cleaning-laundry", price: 2800000, discount: 7, stock: 17, short: "اتو بخار تفال با کفی مقاوم و عملکرد روان.", hook: "کفی مقاوم و عملکرد روان", tags: ["لوازم خانگی"], imageKey: "fv5718" }),
  p({ name: "پنکه پارس خزر مدل 4010", slug: "pars-khazar-4010", sku: "PK-4010", brand: "Pars Khazar", category: "cooling-heating", price: 3500000, discount: 9, stock: 15, short: "پنکه پارس خزر با سرعت‌های قابل تنظیم و طراحی پایه‌دار.", hook: "سرعت قابل تنظیم و طراحی پایه‌دار", tags: ["لوازم خانگی"], imageKey: "پارس خزر 4010" }),
  p({ name: "فن هیتر پارس خزر مدل FH2000P", slug: "pars-khazar-fh2000p", sku: "PK-FH2000P", brand: "Pars Khazar", category: "cooling-heating", price: 3200000, discount: 8, stock: 13, short: "فن هیتر پارس خزر با گرمای سریع و ترموستات.", hook: "گرمای سریع و ترموستات", tags: ["لوازم خانگی"], imageKey: "fh 2000" }),
  p({ name: "بخاری برقی برفاب مدل QH-2800", slug: "barfab-qh-2800", sku: "BAR-QH2800", brand: "Barfab", category: "cooling-heating", price: 2800000, discount: 7, stock: 16, short: "بخاری برقی برفاب با گرمای یکنواخت و ایمنی مناسب.", hook: "گرمای یکنواخت و ایمنی مناسب", tags: ["لوازم خانگی"], imageKey: "qh-2800" }),
  p({ name: "کولر گازی گری مدل Pular", slug: "gery-pular", sku: "GER-PULAR", brand: "Gery", category: "cooling-heating", price: 48000000, discount: 5, stock: 4, short: "کولر گازی گری با سرمایش مؤثر و مصرف بهینه.", hook: "سرمایش مؤثر و مصرف بهینه", tags: ["لوازم خانگی", "پیشنهادی"], imageKey: "pular" }),
  p({ name: "آبگرمکن دیواری بوتان مدل B3115", slug: "butan-b3115", sku: "BUT-B3115", brand: "Butan", category: "cooling-heating", price: 26000000, discount: 6, stock: 7, short: "آبگرمکن دیواری بوتان با گرمای سریع و ایمنی استاندارد.", hook: "گرمای سریع و ایمنی استاندارد", tags: ["لوازم خانگی"], imageKey: "b3115" }),

  /* ===== آشپزخانه و پخت‌وپز ===== */
  p({ name: "سرخ‌کن بدون روغن فیلیپس مدل HD9270", slug: "philips-hd9270", sku: "PHI-HD9270", brand: "Philips", category: "kitchen-appliances", price: 8500000, discount: 10, stock: 18, short: "سرخ‌کن بدون روغن فیلیپس با ظرفیت مناسب خانواده.", hook: "پخت سالم با هوای گرم و استفاده آسان", tags: ["آشپزخانه", "سرخ‌کن", "پرفروش"], imageKey: "hd9270", featured: true }),
  p({ name: "سرخ‌کن بدون روغن نینجا مدل AF160", slug: "ninja-af160", sku: "NIN-AF160", brand: "Ninja", category: "kitchen-appliances", price: 12000000, discount: 7, stock: 9, short: "سرخ‌کن بدون روغن نینجا با ظرفیت بزرگ و عملکرد متنوع.", hook: "ظرفیت بزرگ و عملکرد متنوع", tags: ["آشپزخانه", "سرخ‌کن"], imageKey: "af160" }),
  p({ name: "سرخ‌کن بدون روغن گوسونیک مدل GAF-879", slug: "gosonic-gaf-879", sku: "GOS-GAF879", brand: "Gosonic", category: "kitchen-appliances", price: 5500000, discount: 12, stock: 22, short: "سرخ‌کن بدون روغن گوسونیک با ظرفیت مناسب و قیمت اقتصادی.", hook: "قیمت اقتصادی و استفاده آسان", tags: ["آشپزخانه", "سرخ‌کن"], imageKey: "gaf-879" }),
  p({ name: "سرخ‌کن بدون روغن تفال مدل EY401", slug: "tefal-ey401", sku: "TEF-EY401", brand: "Tefal", category: "kitchen-appliances", price: 7500000, discount: 8, stock: 14, short: "سرخ‌کن بدون روغن تفال با سبد قابل شست‌وشو.", hook: "سبد قابل شست‌وشو و پخت سالم", tags: ["آشپزخانه", "سرخ‌کن"], imageKey: "ey401" }),
  p({ name: "اسپرسوساز دلونگی مدل EC685", slug: "delonghi-ec685", sku: "DEL-EC685", brand: "De'Longhi", category: "kitchen-appliances", price: 18000000, discount: 6, stock: 8, short: "اسپرسوساز دلونگی با طراحی باریک و بخاردهی مناسب.", hook: "طراحی باریک و بخاردهی مناسب", tags: ["آشپزخانه", "قهوه", "پیشنهادی"], imageKey: "ec685" }),
  p({ name: "اسپرسوساز مباشی مدل ME-ECM2013", slug: "mabe-me-ecm2013", sku: "MAB-ECM2013", brand: "Mabe", category: "kitchen-appliances", price: 12000000, discount: 7, stock: 10, short: "اسپرسوساز مباشی با فشار مناسب و استفاده خانگی.", hook: "فشار مناسب و استفاده خانگی", tags: ["آشپزخانه", "قهوه"], imageKey: "me ecm2013" }),
  p({ name: "اسپرسوساز نوا مدل NCM-128EXPS", slug: "nova-ncm-128exps", sku: "NOV-128EXPS", brand: "Nova", category: "kitchen-appliances", price: 9000000, discount: 9, stock: 12, short: "اسپرسوساز نوا با طراحی جمع‌وجور و عملکرد خانگی.", hook: "طراحی جمع‌وجور و عملکرد خانگی", tags: ["آشپزخانه", "قهوه"], imageKey: "ncm 128exps" }),
  p({ name: "آسیاب قهوه دلونگی مدل KG79", slug: "delonghi-kg79", sku: "DEL-KG79", brand: "De'Longhi", category: "kitchen-appliances", price: 3200000, discount: 8, stock: 15, short: "آسیاب قهوه دلونگی با تنظیم درجه آسیاب.", hook: "تنظیم درجه آسیاب و نتیجه یکنواخت", tags: ["آشپزخانه", "قهوه"], imageKey: "kg79" }),
  p({ name: "چای‌ساز میگل مدل GTS070", slug: "mieghel-gts070", sku: "MIE-GTS070", brand: "Mieghel", category: "kitchen-appliances", price: 2200000, discount: 7, stock: 18, short: "چای‌ساز میگل با کتری و قوری هم‌زمان.", hook: "کتری و قوری هم‌زمان", tags: ["آشپزخانه", "چای"], imageKey: "gts 070" }),
  p({ name: "چای‌ساز فلر مدل TS290", slug: "feller-ts290", sku: "FEL-TS290", brand: "Feller", category: "kitchen-appliances", price: 1800000, discount: 8, stock: 20, short: "چای‌ساز فلر با طراحی ساده و استفاده آسان.", hook: "طراحی ساده و استفاده آسان", tags: ["آشپزخانه", "چای"], imageKey: "ts290" }),
  p({ name: "مخلوط‌کن فیلیپس مدل HR2058", slug: "philips-hr2058", sku: "PHI-HR2058", brand: "Philips", category: "kitchen-appliances", price: 2800000, discount: 9, stock: 17, short: "مخلوط‌کن فیلیپس با پارچ مقاوم و تیغه مناسب.", hook: "پارچ مقاوم و تیغه مناسب", tags: ["آشپزخانه", "مخلوط‌کن"], imageKey: "hr2058" }),
  p({ name: "مخلوط‌کن پاناسونیک مدل MX-EX1081", slug: "panasonic-mx-ex1081", sku: "PAN-EX1081", brand: "Panasonic", category: "kitchen-appliances", price: 3200000, discount: 7, stock: 13, short: "مخلوط‌کن پاناسونیک با عملکرد قدرتمند و طراحی کاربردی.", hook: "عملکرد قدرتمند و طراحی کاربردی", tags: ["آشپزخانه", "مخلوط‌کن"], imageKey: "mx-ex1081" }),
  p({ name: "آبمیوه‌گیری پارس خزر مدل Tiger", slug: "pars-khazar-tiger", sku: "PK-TIGER", brand: "Pars Khazar", category: "kitchen-appliances", price: 3800000, discount: 8, stock: 11, short: "آبمیوه‌گیری پارس خزر با موتور مناسب و استفاده روزمره.", hook: "موتور مناسب و استفاده روزمره", tags: ["آشپزخانه"], imageKey: "پارس خزر tiger" }),
  p({ name: "غذاساز فیلیپس مدل HR7320", slug: "philips-hr7320", sku: "PHI-HR7320", brand: "Philips", category: "kitchen-appliances", price: 8500000, discount: 7, stock: 9, short: "غذاساز فیلیپس با لوازم متنوع و عملکرد چندکاره.", hook: "لوازم متنوع و عملکرد چندکاره", tags: ["آشپزخانه", "غذاساز"], imageKey: "hr7320" }),
  p({ name: "پلوپز پارس خزر مدل RC-181TS", slug: "pars-khazar-rc-181ts", sku: "PK-RC181TS", brand: "Pars Khazar", category: "kitchen-appliances", price: 3200000, discount: 8, stock: 16, short: "پلوپز پارس خزر با ظرفیت مناسب خانواده.", hook: "ظرفیت مناسب و پخت یکنواخت", tags: ["آشپزخانه"], imageKey: "rc 181 ts" }),
  p({ name: "زودپز برقی نوتریکوک مدل NC-SP208K", slug: "nutricook-nc-sp208k", sku: "NUT-SP208K", brand: "Nutricook", category: "kitchen-appliances", price: 5800000, discount: 6, stock: 10, short: "زودپز برقی نوتریکوک با برنامه‌های متنوع پخت.", hook: "برنامه‌های متنوع و پخت سریع", tags: ["آشپزخانه", "پیشنهادی"], imageKey: "nc sp208k" }),
  p({ name: "کتری برقی بوش مدل TWK3A011", slug: "bosch-twk3a011", sku: "BOS-TWK3A011", brand: "Bosch", category: "kitchen-appliances", price: 1600000, discount: 7, stock: 19, short: "کتری برقی بوش با جوش سریع و طراحی ایمن.", hook: "جوش سریع و طراحی ایمن", tags: ["آشپزخانه"], imageKey: "twk3a011" }),
  p({ name: "توستر فیلیپس مدل HD2581", slug: "philips-hd2581", sku: "PHI-HD2581", brand: "Philips", category: "kitchen-appliances", price: 1500000, discount: 8, stock: 21, short: "توستر فیلیپس با دو شکاف و تنظیم درجه برشته‌شدن.", hook: "دو شکاف و تنظیم درجه برشته‌شدن", tags: ["آشپزخانه"], imageKey: "hd2581" }),
  p({ name: "همزن برقی کاسه‌دار گوسونیک مدل GSM-905", slug: "gosonic-gsm-905", sku: "GOS-GSM905", brand: "Gosonic", category: "kitchen-appliances", price: 1800000, discount: 10, stock: 23, short: "همزن برقی گوسونیک با کاسه و لوازم جانبی.", hook: "کاسه و لوازم جانبی همراه", tags: ["آشپزخانه", "پرفروش"], imageKey: "gsm-905" }),
  p({ name: "خردکن مولینکس مدل DPA141", slug: "moulinex-dpa141", sku: "MOU-DPA141", brand: "Moulinex", category: "kitchen-appliances", price: 1600000, discount: 8, stock: 20, short: "خردکن مولینکس با عملکرد سریع و شست‌وشوی آسان.", hook: "عملکرد سریع و شست‌وشوی آسان", tags: ["آشپزخانه"], imageKey: "dpa141" }),

  /* ===== زیبایی و مراقبت پوست ===== */
  p({ name: "ضدآفتاب بی‌رنگ مای مدل Smart Defense SPF50", slug: "may-smart-defense-spf50", sku: "MAY-SD50", brand: "May", category: "skin-care", price: 750000, discount: 10, stock: 30, short: "ضدآفتاب بی‌رنگ مای با SPF50 برای پوست معمولی.", hook: "بافت سبک و محافظت روزانه", tags: ["مراقبت پوست", "ضدآفتاب"], imageKey: "مای smart defense" }),
  p({ name: "ضدآفتاب رنگی مای SPF50", slug: "may-tinted-spf50", sku: "MAY-T50", brand: "May", category: "skin-care", price: 780000, discount: 8, stock: 26, short: "ضدآفتاب رنگی مای با SPF50 و پوشش طبیعی.", hook: "پوشش طبیعی و محافظت روزانه", tags: ["مراقبت پوست", "ضدآفتاب"], imageKey: "مای رنگی spf50" }),
  p({ name: "ضدآفتاب لافارر SPF50", slug: "lafarrar-spf50", sku: "LAF-SP50", brand: "LaFarrar", category: "skin-care", price: 850000, discount: 9, stock: 22, short: "ضدآفتاب لافارر با SPF50 و بافت مناسب پوست.", hook: "محافظت بالا و بافت سبک", tags: ["مراقبت پوست", "ضدآفتاب"], imageKey: "lafarrar" }),
  p({ name: "ضدآفتاب الارو SPF50", slug: "alaro-spf50", sku: "ALA-SP50", brand: "Alaro", category: "skin-care", price: 620000, discount: 10, stock: 28, short: "ضدآفتاب الارو با SPF50 و استفاده روزانه.", hook: "استفاده آسان و محافظت روزانه", tags: ["مراقبت پوست", "ضدآفتاب"], imageKey: "alaro" }),
  p({ name: "ضدآفتاب سینره SPF50", slug: "cinere-spf50", sku: "CIN-SP50", brand: "Cinere", category: "skin-care", price: 690000, discount: 7, stock: 25, short: "ضدآفتاب سینره با SPF50 و مناسب پوست حساس.", hook: "مناسب پوست حساس و محافظت روزانه", tags: ["مراقبت پوست", "ضدآفتاب", "پرفروش"], imageKey: "cinere" }),
  p({ name: "کرم آبرسان کامان مدل WaterBomb", slug: "caman-waterbomb", sku: "CAM-WB", brand: "Caman", category: "skin-care", price: 480000, discount: 12, stock: 35, short: "کرم آبرسان کامان با بافت سبک و آبرسانی روزانه.", hook: "بافت سبک و آبرسانی روزانه", tags: ["مراقبت پوست"], imageKey: "waterbomb" }),
  p({ name: "کرم آبرسان نوتروژینا مدل Hydro Boost", slug: "neutrogena-hydro-boost", sku: "NEU-HB", brand: "Neutrogena", category: "skin-care", price: 1250000, discount: 6, stock: 18, short: "کرم آبرسان نوتروژینا با هیالورونیک اسید.", hook: "آبرسانی مؤثر و بافت سبک", tags: ["مراقبت پوست", "پیشنهادی"], imageKey: "نوتروژینا hydro boost کرم" }),
  p({ name: "سرم نیاسینامید ۱۰٪ اوردینری", slug: "the-ordinary-niacinamide-10", sku: "ORD-NIA10", brand: "The Ordinary", category: "skin-care", price: 980000, discount: 5, stock: 20, short: "سرم نیاسینامید ۱۰٪ اوردینری برای بهبود ظاهر پوست.", hook: "فرمول ساده و استفاده در روتین پوستی", tags: ["مراقبت پوست", "سرم", "پیشنهادی"], imageKey: "اوردینری نیاسینامید" }),
  p({ name: "سرم هیالورونیک اسید ۲٪ اوردینری", slug: "the-ordinary-hyaluronic-2", sku: "ORD-HA2", brand: "The Ordinary", category: "skin-care", price: 920000, discount: 5, stock: 19, short: "سرم هیالورونیک اسید ۲٪ اوردینری برای آبرسانی پوست.", hook: "آبرسانی سبک و مناسب استفاده روزانه", tags: ["مراقبت پوست", "سرم"], imageKey: "هیالورونیک اوردینری" }),
  p({ name: "سرم ویتامین C بالانس", slug: "balance-vitamin-c-serum", sku: "BAL-VC", brand: "Balance", category: "skin-care", price: 550000, discount: 10, stock: 24, short: "سرم ویتامین C بالانس برای روشن‌تر شدن ظاهر پوست.", hook: "ویتامین C و استفاده روزانه", tags: ["مراقبت پوست", "سرم"], imageKey: "بالانس ویتامین" }),
  p({ name: "میسلار واتر بایودرما Sensibio H2O", slug: "bioderma-sensibio-h2o", sku: "BIO-SH2O", brand: "Bioderma", category: "skin-care", price: 1350000, discount: 6, stock: 16, short: "میسلار واتر بایودرما برای پاکسازی پوست حساس.", hook: "پاکسازی ملایم و مناسب پوست حساس", tags: ["مراقبت پوست", "پیشنهادی"], imageKey: "sensibio" }),
  p({ name: "میسلار واتر گارنیر مدل پوست حساس", slug: "garnier-micellar-sensitive", sku: "GAR-MIC", brand: "Garnier", category: "skin-care", price: 480000, discount: 12, stock: 30, short: "میسلار واتر گارنیر برای پاکسازی آرایش و پوست حساس.", hook: "پاکسازی آسان و مناسب پوست حساس", tags: ["مراقبت پوست", "پرفروش"], imageKey: "garnier micellar" }),
  p({ name: "ژل شست‌وشوی صورت سیمپل مدل Refreshing", slug: "simple-refreshing-face-wash", sku: "SIM-RFW", brand: "Simple", category: "skin-care", price: 380000, discount: 10, stock: 32, short: "ژل شست‌وشوی صورت سیمپل برای پوست حساس.", hook: "فرمول ملایم و مناسب پوست حساس", tags: ["مراقبت پوست"], imageKey: "simple refreshing" }),
  p({ name: "ژل شست‌وشوی صورت نوتروژینا مدل Hydro Boost", slug: "neutrogena-hydro-boost-face-wash", sku: "NEU-HBFW", brand: "Neutrogena", category: "skin-care", price: 850000, discount: 7, stock: 21, short: "ژل شست‌وشوی صورت نوتروژینا با آبرسانی پوست.", hook: "شست‌وشوی ملایم و آبرسانی", tags: ["مراقبت پوست"], imageKey: "نوتروژینا hydro boost شستشو" }),
  p({ name: "کرم مرطوب‌کننده نیوآ Soft", slug: "nivea-soft", sku: "NIV-SOFT", brand: "Nivea", category: "skin-care", price: 420000, discount: 8, stock: 34, short: "کرم مرطوب‌کننده نیوآ با بافت سبک و استفاده روزانه.", hook: "بافت سبک و آبرسانی روزانه", tags: ["مراقبت پوست"], imageKey: "nivea soft" }),
  p({ name: "کرم ترمیم‌کننده سیکالفیت اوِن", slug: "avene-cicalfate", sku: "AVE-CIC", brand: "Avène", category: "skin-care", price: 1450000, discount: 5, stock: 14, short: "کرم ترمیم‌کننده اوِن برای پوست تحریک‌شده.", hook: "ترمیم و آرام‌سازی پوست حساس", tags: ["مراقبت پوست", "پیشنهادی"], imageKey: "cicalfate" }),
  p({ name: "کرم ترمیم‌کننده سیکاپلاست لاروش پوزای", slug: "la-roche-posay-cicaplast", sku: "LRP-CIC", brand: "La Roche-Posay", category: "skin-care", price: 1350000, discount: 6, stock: 15, short: "کرم ترمیم‌کننده لاروش پوزای برای پوست خشک و حساس.", hook: "ترمیم و محافظت از پوست خشک", tags: ["مراقبت پوست", "پیشنهادی"], imageKey: "cicaplast" }),
  p({ name: "ماسک مو لورآل Elseve", slug: "loreal-elseve-hair-mask", sku: "LOR-ELM", brand: "L'Oréal", category: "hair-care", price: 620000, discount: 9, stock: 26, short: "ماسک مو لورآل برای نرمی و درخشندگی مو.", hook: "نرمی و درخشندگی مو", tags: ["مراقبت مو"], imageKey: "elseve" }),
  p({ name: "شامپو ضدشوره هد اند شولدرز", slug: "head-shoulders-anti-dandruff", sku: "HS-AD", brand: "Head & Shoulders", category: "hair-care", price: 380000, discount: 10, stock: 38, short: "شامپو ضدشوره هد اند شولدرز برای کنترل شوره.", hook: "کنترل شوره و استفاده روزانه", tags: ["مراقبت مو", "شامپو", "پرفروش"], imageKey: "هد اند شولدرز" }),
  p({ name: "شامپو تقویت‌کننده فولیکا", slug: "folica-strengthening-shampoo", sku: "FOL-STR", brand: "Folica", category: "hair-care", price: 450000, discount: 8, stock: 29, short: "شامپو تقویت‌کننده فولیکا برای مراقبت از مو.", hook: "تقویت و مراقبت از مو", tags: ["مراقبت مو", "شامپو"], imageKey: "فولیکا تقویت" }),

  /* ===== لوازم شخصی و برقی ===== */
  p({ name: "ماشین اصلاح فیلیپس مدل MG3710", slug: "philips-mg3710", sku: "PHI-MG3710", brand: "Philips", category: "personal-care", price: 3200000, discount: 8, stock: 16, short: "ماشین اصلاح فیلیپس با لوازم متنوع و استفاده آسان.", hook: "لوازم متنوع و اصلاح دقیق", tags: ["لوازم شخصی", "اصلاح"], imageKey: "mg3710" }),
  p({ name: "ماشین اصلاح فیلیپس مدل BT3221", slug: "philips-bt3221", sku: "PHI-BT3221", brand: "Philips", category: "personal-care", price: 2600000, discount: 7, stock: 20, short: "ماشین اصلاح فیلیپس با طراحی ارگونومیک.", hook: "طراحی ارگونومیک و اصلاح راحت", tags: ["لوازم شخصی", "اصلاح"], imageKey: "bt3221" }),
  p({ name: "ماشین اصلاح براون مدل MGK3221", slug: "braun-mgk3221", sku: "BRA-MGK3221", brand: "Braun", category: "personal-care", price: 3800000, discount: 6, stock: 14, short: "ماشین اصلاح براون با تیغه‌های دقیق و لوازم چندکاره.", hook: "تیغه دقیق و لوازم چندکاره", tags: ["لوازم شخصی", "اصلاح"], imageKey: "mgk3221" }),
  p({ name: "ماشین اصلاح وی جی آر مدل V-290", slug: "vgr-v-290", sku: "VGR-V290", brand: "VGR", category: "personal-care", price: 1500000, discount: 12, stock: 25, short: "ماشین اصلاح وی جی آر با قیمت اقتصادی و استفاده آسان.", hook: "قیمت اقتصادی و استفاده آسان", tags: ["لوازم شخصی", "اصلاح"], imageKey: "v-290" }),
  p({ name: "ریش‌تراش فیلیپس مدل S1121", slug: "philips-s1121", sku: "PHI-S1121", brand: "Philips", category: "personal-care", price: 2800000, discount: 7, stock: 18, short: "ریش‌تراش فیلیپس با تیغه مناسب و استفاده خشک یا مرطوب.", hook: "استفاده خشک یا مرطوب", tags: ["لوازم شخصی", "اصلاح"], imageKey: "s1121" }),
  p({ name: "ریش‌تراش براون سری ۳ مدل 300s", slug: "braun-series-3-300s", sku: "BRA-300S", brand: "Braun", category: "personal-care", price: 3600000, discount: 6, stock: 13, short: "ریش‌تراش براون سری ۳ با عملکرد دقیق و طراحی ارگونومیک.", hook: "اصلاح دقیق و طراحی ارگونومیک", tags: ["لوازم شخصی", "اصلاح"], imageKey: "300s" }),
  p({ name: "سشوار فیلیپس مدل BHD300", slug: "philips-bhd300", sku: "PHI-BHD300", brand: "Philips", category: "personal-care", price: 1800000, discount: 9, stock: 22, short: "سشوار فیلیپس با توان مناسب و تنظیمات ساده.", hook: "توان مناسب و استفاده آسان", tags: ["لوازم شخصی", "سشوار"], imageKey: "bhd300" }),
  p({ name: "سشوار رمینگتون مدل D5210", slug: "remington-d5210", sku: "REM-D5210", brand: "Remington", category: "personal-care", price: 2200000, discount: 8, stock: 17, short: "سشوار رمینگتون با توان مناسب و طراحی سبک.", hook: "طراحی سبک و خشک‌کردن سریع", tags: ["لوازم شخصی", "سشوار"], imageKey: "d5210" }),
  p({ name: "اتو مو رمینگتون مدل S3500", slug: "remington-s3500", sku: "REM-S3500", brand: "Remington", category: "personal-care", price: 1900000, discount: 7, stock: 19, short: "اتو مو رمینگتون با صفحات سرامیکی و گرم‌شدن سریع.", hook: "صفحات سرامیکی و گرم‌شدن سریع", tags: ["لوازم شخصی"], imageKey: "s3500" }),
  p({ name: "اتو مو فیلیپس مدل BHS375", slug: "philips-bhs375", sku: "PHI-BHS375", brand: "Philips", category: "personal-care", price: 2100000, discount: 8, stock: 16, short: "اتو مو فیلیپس با صفحات سرامیکی و استفاده آسان.", hook: "صفحات سرامیکی و استفاده آسان", tags: ["لوازم شخصی"], imageKey: "bhs375" }),
  p({ name: "فرکننده مو رمینگتون مدل CI5319", slug: "remington-ci5319", sku: "REM-CI5319", brand: "Remington", category: "personal-care", price: 2400000, discount: 7, stock: 14, short: "فرکننده مو رمینگتون با طراحی مناسب و گرم‌شدن سریع.", hook: "فر طبیعی و گرم‌شدن سریع", tags: ["لوازم شخصی"], imageKey: "ci5319" }),
  p({ name: "مسواک برقی اورال بی مدل Vitality", slug: "oral-b-vitality", sku: "ORB-VIT", brand: "Oral-B", category: "personal-care", price: 1600000, discount: 10, stock: 24, short: "مسواک برقی اورال بی با طراحی مناسب و استفاده روزانه.", hook: "مسواک دقیق و استفاده روزانه", tags: ["لوازم شخصی", "سلامت"], imageKey: "vitality" }),
  p({ name: "مسواک برقی فیلیپس مدل HX3216", slug: "philips-hx3216", sku: "PHI-HX3216", brand: "Philips", category: "personal-care", price: 1900000, discount: 8, stock: 20, short: "مسواک برقی فیلیپس با سر مسواک مناسب و تایمر.", hook: "تایمر و مسواک دقیق", tags: ["لوازم شخصی", "سلامت"], imageKey: "hx3216" }),
  p({ name: "فشارسنج دیجیتال امرن مدل M2", slug: "omron-m2", sku: "OMR-M2", brand: "Omron", category: "health-devices", price: 2600000, discount: 7, stock: 15, short: "فشارسنج دیجیتال امرن با نمایشگر خوانا و استفاده خانگی.", hook: "اندازه‌گیری آسان و نمایشگر خوانا", tags: ["سلامت", "پیشنهادی"], imageKey: "امرن m2" }),
  p({ name: "فشارسنج دیجیتال بیورر مدل BM27", slug: "beurer-bm27", sku: "BEU-BM27", brand: "Beurer", category: "health-devices", price: 2900000, discount: 6, stock: 12, short: "فشارسنج دیجیتال بیورر با حافظه و نمایشگر واضح.", hook: "حافظه اندازه‌گیری و نمایشگر واضح", tags: ["سلامت"], imageKey: "bm27" }),
  p({ name: "ترازو دیجیتال شیائومی مدل Mi Body Composition Scale 2", slug: "xiaomi-mi-body-composition-scale-2", sku: "XIA-SCALE2", brand: "Xiaomi", category: "health-devices", price: 1200000, discount: 9, stock: 23, short: "ترازو دیجیتال شیائومی با اتصال به اپلیکیشن.", hook: "اتصال به اپلیکیشن و اندازه‌گیری ترکیبات بدن", tags: ["شیائومی", "سلامت"], imageKey: "composition scale 2" }),
  p({ name: "دماسنج دیجیتال بیورر مدل FT09", slug: "beurer-ft09", sku: "BEU-FT09", brand: "Beurer", category: "health-devices", price: 900000, discount: 8, stock: 27, short: "دماسنج دیجیتال بیورر با اندازه‌گیری سریع.", hook: "اندازه‌گیری سریع و استفاده آسان", tags: ["سلامت"], imageKey: "ft09" }),
  p({ name: "دستگاه بخور سرد امسیگ مدل US424", slug: "mec-us424", sku: "MEC-US424", brand: "MEC", category: "health-devices", price: 3500000, discount: 7, stock: 14, short: "دستگاه بخور سرد امسیگ با مخزن مناسب و عملکرد آرام.", hook: "بخور آرام و رطوبت‌رسانی مناسب", tags: ["سلامت", "لوازم خانگی"], imageKey: "us424" }),
  p({ name: "ماساژور تفنگی شیائومی مدل Massage Gun Mini", slug: "xiaomi-massage-gun-mini", sku: "XIA-MGM", brand: "Xiaomi", category: "health-devices", price: 2800000, discount: 8, stock: 17, short: "ماساژور تفنگی شیائومی با طراحی جمع‌وجور و سرهای متنوع.", hook: "طراحی جمع‌وجور و سرهای متنوع", tags: ["شیائومی", "سلامت"], imageKey: "شیائومی massage gun" }),
  p({ name: "دستگاه تصفیه آب خانگی سافت واتر مدل RO", slug: "soft-water-ro", sku: "SW-RO", brand: "Soft Water", category: "air-water-purifiers", price: 8500000, discount: 6, stock: 8, short: "دستگاه تصفیه آب خانگی سافت واتر با فیلترهای چندمرحله‌ای.", hook: "فیلتر چندمرحله‌ای و تصفیه خانگی", tags: ["لوازم خانگی", "پیشنهادی"], imageKey: "soft water" }),

  /* ===== ورزش و طبیعت‌گردی ===== */
  p({ name: "دمبل روکش‌دار ۵ کیلوگرمی تن‌زیپ", slug: "tonzip-dumbbell-5kg", sku: "TON-DB5", brand: "Tonzip", category: "fitness", price: 350000, discount: 10, stock: 30, short: "دمبل روکش‌دار ۵ کیلوگرمی مناسب تمرین خانگی.", hook: "روکش محافظ و استفاده خانگی", tags: ["ورزش"], imageKey: "dumbbell 5" }),
  p({ name: "دمبل روکش‌دار ۱۰ کیلوگرمی تن‌زیپ", slug: "tonzip-dumbbell-10kg", sku: "TON-DB10", brand: "Tonzip", category: "fitness", price: 650000, discount: 10, stock: 24, short: "دمبل روکش‌دار ۱۰ کیلوگرمی مناسب تمرین قدرتی.", hook: "وزن مناسب و روکش محافظ", tags: ["ورزش"], imageKey: "dumbbell 10" }),
  p({ name: "کش ورزشی پاورباند تن‌زیپ", slug: "powerband-resistance-band", sku: "PWB-BAND", brand: "Powerband", category: "fitness", price: 250000, discount: 12, stock: 40, short: "کش ورزشی پاورباند برای تمرین مقاومتی و کششی.", hook: "تمرین مقاومتی و حمل آسان", tags: ["ورزش"], imageKey: "powerband" }),
  p({ name: "مت یوگا مدل TPE ضخامت ۶ میلی‌متر", slug: "tpe-yoga-mat-6mm", sku: "GEN-YM6", brand: "متفرقه", category: "fitness", price: 450000, discount: 8, stock: 35, short: "مت یوگا TPE با ضخامت ۶ میلی‌متر و سطح ضدلغزش.", hook: "سطح ضدلغزش و ضخامت مناسب", tags: ["ورزش"], imageKey: "yoga mat" }),
  p({ name: "زیرانداز ورزشی آدیداس", slug: "adidas-training-mat", sku: "ADI-MAT", brand: "Adidas", category: "fitness", price: 850000, discount: 7, stock: 22, short: "زیرانداز ورزشی آدیداس برای تمرین خانگی.", hook: "راحتی تمرین و حمل آسان", tags: ["ورزش"], imageKey: "adidas mat" }),
  p({ name: "توپ فوتبال آدیداس مدل UCL", slug: "adidas-ucl-football", sku: "ADI-UCL", brand: "Adidas", category: "ball-rackets", price: 1200000, discount: 9, stock: 20, short: "توپ فوتبال آدیداس مدل UCL برای بازی و تمرین.", hook: "طراحی رسمی و دوام مناسب", tags: ["ورزش"], imageKey: "adidas ucl" }),
  p({ name: "توپ فوتبال مولتن مدل F5A", slug: "molten-f5a-football", sku: "MOL-F5A", brand: "Molten", category: "ball-rackets", price: 1800000, discount: 6, stock: 16, short: "توپ فوتبال مولتن مدل F5A با دوام مناسب.", hook: "دوام مناسب و کنترل خوب", tags: ["ورزش"], imageKey: "molten f5a" }),
  p({ name: "توپ والیبال مولتن مدل V5M5000", slug: "molten-v5m5000-volleyball", sku: "MOL-V5M5000", brand: "Molten", category: "ball-rackets", price: 1600000, discount: 7, stock: 18, short: "توپ والیبال مولتن مدل V5M5000 برای بازی و تمرین.", hook: "کنترل خوب و دوام مناسب", tags: ["ورزش"], imageKey: "v5m5000" }),
  p({ name: "توپ بسکتبال مولتن مدل BG3800", slug: "molten-bg3800-basketball", sku: "MOL-BG3800", brand: "Molten", category: "ball-rackets", price: 1900000, discount: 6, stock: 15, short: "توپ بسکتبال مولتن مدل BG3800 با چنگش مناسب.", hook: "چنگش مناسب و دوام خوب", tags: ["ورزش"], imageKey: "bg3800" }),
  p({ name: "راکت بدمینتون یونکس مدل GR303", slug: "yonex-gr303-racket", sku: "YON-GR303", brand: "Yonex", category: "ball-rackets", price: 1200000, discount: 8, stock: 17, short: "راکت بدمینتون یونکس مدل GR303 مناسب تمرین.", hook: "وزن سبک و کنترل مناسب", tags: ["ورزش"], imageKey: "gr303" }),
  p({ name: "راکت تنیس ویلسون مدل Federer", slug: "wilson-federer-racket", sku: "WIL-FED", brand: "Wilson", category: "ball-rackets", price: 3500000, discount: 5, stock: 8, short: "راکت تنیس ویلسون مدل Federer برای بازی و تمرین.", hook: "کنترل خوب و طراحی حرفه‌ای", tags: ["ورزش"], imageKey: "federer" }),
  p({ name: "کفش ورزشی مردانه نایک مدل Revolution 7", slug: "nike-revolution-7-men", sku: "NIK-REV7", brand: "Nike", category: "sportswear", price: 3800000, discount: 8, stock: 14, short: "کفش ورزشی مردانه نایک با کفی راحت.", hook: "کفی راحت و استفاده روزانه", tags: ["کفش ورزشی", "ورزش"], imageKey: "revolution 7" }),
  p({ name: "کفش ورزشی مردانه آدیداس مدل Runfalcon 3", slug: "adidas-runfalcon-3-men", sku: "ADI-RF3", brand: "Adidas", category: "sportswear", price: 3200000, discount: 10, stock: 16, short: "کفش ورزشی مردانه آدیداس با طراحی سبک.", hook: "طراحی سبک و راحتی پا", tags: ["کفش ورزشی", "ورزش"], imageKey: "runfalcon 3" }),
  p({ name: "کفش ورزشی زنانه اسکیچرز مدل Go Walk", slug: "skechers-go-walk-women", sku: "SKE-GOW", brand: "Skechers", category: "sportswear", price: 3500000, discount: 7, stock: 12, short: "کفش ورزشی زنانه اسکیچرز با کفی نرم.", hook: "کفی نرم و پیاده‌روی راحت", tags: ["کفش ورزشی", "ورزش"], imageKey: "go walk" }),
  p({ name: "کوله‌پشتی کوهنوردی دیوتر مدل Futura 27", slug: "deuter-futura-27", sku: "DEU-F27", brand: "Deuter", category: "camping", price: 6500000, discount: 6, stock: 9, short: "کوله‌پشتی کوهنوردی دیوتر با ظرفیت ۲۷ لیتر.", hook: "ظرفیت ۲۷ لیتر و طراحی ارگونومیک", tags: ["کوهنوردی", "ورزش"], imageKey: "futura 27" }),
  p({ name: "چراغ پیشانی پتزل مدل Tikkina", slug: "petzl-tikkina", sku: "PET-TIK", brand: "Petzl", category: "camping", price: 1200000, discount: 8, stock: 18, short: "چراغ پیشانی پتزل با نور مناسب و وزن سبک.", hook: "وزن سبک و نور مناسب", tags: ["کوهنوردی"], imageKey: "tikkina" }),
  p({ name: "قمقمه ورزشی استنلی مدل Quencher", slug: "stanley-quencher", sku: "STA-QUE", brand: "Stanley", category: "camping", price: 1800000, discount: 7, stock: 15, short: "قمقمه ورزشی استنلی با عایق‌بندی مناسب.", hook: "عایق‌بندی مناسب و حمل آسان", tags: ["ورزش"], imageKey: "استنلی quencher" }),
  p({ name: "فلاسک کوهنوردی سانتکو مدل K2", slug: "santeco-k2-flask", sku: "SAN-K2", brand: "Santeco", category: "camping", price: 1200000, discount: 8, stock: 20, short: "فلاسک کوهنوردی سانتکو با بدنه مقاوم.", hook: "بدنه مقاوم و نگهداری دما", tags: ["کوهنوردی"], imageKey: "سانتکو k2" }),
  p({ name: "چادر مسافرتی اف‌آی‌تی مدل ۸ نفره", slug: "fti-8-person-tent", sku: "FTI-T8", brand: "FTI", category: "camping", price: 8500000, discount: 5, stock: 6, short: "چادر مسافرتی ۸ نفره اف‌آی‌تی برای سفر گروهی.", hook: "فضای بزرگ و نصب آسان", tags: ["کوهنوردی", "ورزش"], imageKey: "fti tent" }),
  p({ name: "کیسه خواب کله‌گاوی مدل ۲۵۰", slug: "kolegavi-sleeping-bag-250", sku: "KOL-250", brand: "Kolegavi", category: "camping", price: 2500000, discount: 7, stock: 10, short: "کیسه خواب کله‌گاوی برای سفر و کمپینگ.", hook: "گرمای مناسب و حمل آسان", tags: ["کوهنوردی"], imageKey: "کله گاوی کیسه خواب" }),

  /* ===== کودک و اسباب‌بازی ===== */
  p({ name: "لگو کلاسیک مدل 10698", slug: "lego-classic-10698", sku: "LEG-10698", brand: "LEGO", category: "lego", price: 1800000, discount: 6, stock: 12, short: "ست لگو کلاسیک با قطعات متنوع برای ساخت‌وساز.", hook: "قطعات متنوع و بازی خلاقانه", tags: ["لگو", "اسباب‌بازی"], imageKey: "lego 10698" }),
  p({ name: "لگو تکنیک مدل 42151", slug: "lego-technic-42151", sku: "LEG-42151", brand: "LEGO", category: "lego", price: 1200000, discount: 8, stock: 14, short: "ست لگو تکنیک با طراحی مکانیکی.", hook: "طراحی مکانیکی و ساختنی", tags: ["لگو", "اسباب‌بازی"], imageKey: "lego 42151" }),
  p({ name: "لگو سیتی مدل 60337", slug: "lego-city-60337", sku: "LEG-60337", brand: "LEGO", category: "lego", price: 3500000, discount: 5, stock: 7, short: "ست لگو سیتی با قطعات و شخصیت‌های متنوع.", hook: "قطعات متنوع و بازی داستانی", tags: ["لگو", "اسباب‌بازی"], imageKey: "lego 60337" }),
  p({ name: "پازل ۱۰۰۰ تکه طرح منظره", slug: "landscape-puzzle-1000", sku: "GEN-PZ1000", brand: "متفرقه", category: "puzzles-games", price: 350000, discount: 10, stock: 28, short: "پازل ۱۰۰۰ تکه با طرح منظره برای سرگرمی.", hook: "سرگرمی خانوادگی و تقویت تمرکز", tags: ["بازی فکری"], imageKey: "puzzle 1000" }),
  p({ name: "بازی فکری جنگا", slug: "jenga-game", sku: "GEN-JENGA", brand: "متفرقه", category: "puzzles-games", price: 280000, discount: 12, stock: 32, short: "بازی فکری جنگا برای دورهمی و سرگرمی.", hook: "بازی گروهی و سرگرم‌کننده", tags: ["بازی فکری"], imageKey: "jenga" }),
  p({ name: "بازی فکری اونو", slug: "uno-game", sku: "GEN-UNO", brand: "متفرقه", category: "puzzles-games", price: 150000, discount: 10, stock: 40, short: "بازی کارتی اونو برای دورهمی خانوادگی.", hook: "بازی کارتی سریع و گروهی", tags: ["بازی فکری"], imageKey: "uno" }),
  p({ name: "بازی فکری مونوپولی", slug: "monopoly-game", sku: "GEN-MONO", brand: "متفرقه", category: "puzzles-games", price: 650000, discount: 8, stock: 20, short: "بازی فکری مونوپولی برای سرگرمی خانوادگی.", hook: "بازی استراتژیک و گروهی", tags: ["بازی فکری"], imageKey: "monopoly" }),
  p({ name: "عروسک باربی مدل Fashionista", slug: "barbie-fashionista", sku: "BAR-FASH", brand: "Barbie", category: "dolls-toys", price: 1200000, discount: 7, stock: 16, short: "عروسک باربی مدل Fashionista با لباس و اکسسوری.", hook: "لباس و اکسسوری متنوع", tags: ["اسباب‌بازی", "کودک"], imageKey: "barbie fashionista" }),
  p({ name: "ماشین کنترلی شارژی مدل آفرود", slug: "rc-offroad-car", sku: "GEN-RCCAR", brand: "متفرقه", category: "dolls-toys", price: 950000, discount: 9, stock: 18, short: "ماشین کنترلی شارژی آفرود برای بازی در فضای باز.", hook: "کنترل آسان و طراحی مقاوم", tags: ["اسباب‌بازی"], imageKey: "off road car" }),
  p({ name: "قطار اسباب‌بازی مدل ریلی", slug: "toy-railway-train", sku: "GEN-TRAIN", brand: "متفرقه", category: "dolls-toys", price: 750000, discount: 8, stock: 21, short: "قطار اسباب‌بازی ریلی برای بازی و ساخت مسیر.", hook: "مسیر ریلی و بازی خلاقانه", tags: ["اسباب‌بازی"], imageKey: "toy train" }),
  p({ name: "تخته وایت‌برد کودک مدل آموزشی", slug: "kids-whiteboard", sku: "GEN-WB", brand: "متفرقه", category: "dolls-toys", price: 550000, discount: 10, stock: 23, short: "تخته وایت‌برد کودک برای نقاشی و تمرین.", hook: "نقاشی و تمرین کودکانه", tags: ["اسباب‌بازی", "کودک"], imageKey: "whiteboard" }),
  p({ name: "سه‌چرخه کودک مدل بیبی‌لند", slug: "babyland-tricycle", sku: "BAB-TRI", brand: "Babyland", category: "baby-gear", price: 2800000, discount: 7, stock: 9, short: "سه‌چرخه کودک بیبی‌لند با طراحی ایمن.", hook: "طراحی ایمن و استفاده آسان", tags: ["کودک"], imageKey: "babyland tricycle" }),
  p({ name: "کالسکه کودک دلیجان مدل بنیتا", slug: "delijan-benita-stroller", sku: "DEL-BEN", brand: "Delijan", category: "baby-gear", price: 12000000, discount: 5, stock: 6, short: "کالسکه کودک دلیجان با طراحی سبک و ایمن.", hook: "طراحی سبک و ایمنی کودک", tags: ["کودک", "پیشنهادی"], imageKey: "benita" }),
  p({ name: "صندلی غذای کودک دلیجان مدل الیزه", slug: "delijan-elize-high-chair", sku: "DEL-ELI", brand: "Delijan", category: "baby-gear", price: 5500000, discount: 6, stock: 8, short: "صندلی غذای کودک دلیجان با تنظیم ارتفاع.", hook: "تنظیم ارتفاع و استفاده آسان", tags: ["کودک"], imageKey: "elize" }),
  p({ name: "صندلی ماشین کودک دلیجان مدل الیت", slug: "delijan-elite-car-seat", sku: "DEL-CS", brand: "Delijan", category: "baby-gear", price: 8500000, discount: 6, stock: 7, short: "صندلی ماشین کودک دلیجان با ایمنی مناسب.", hook: "ایمنی کودک در سفر", tags: ["کودک"], imageKey: "elite car seat" }),
  p({ name: "شیشه شیر اونت مدل Natural", slug: "philips-avent-natural-bottle", sku: "PHI-AVN", brand: "Philips", category: "baby-gear", price: 450000, discount: 8, stock: 30, short: "شیشه شیر اونت با طراحی طبیعی و استفاده آسان.", hook: "طراحی طبیعی و استفاده آسان", tags: ["کودک"], imageKey: "اونت natural" }),
  p({ name: "شیشه شیر دکتر براون مدل Options", slug: "dr-browns-options-bottle", sku: "DRB-OPT", brand: "Dr. Brown's", category: "baby-gear", price: 520000, discount: 7, stock: 25, short: "شیشه شیر دکتر براون با سیستم تهویه.", hook: "سیستم تهویه و استفاده راحت", tags: ["کودک"], imageKey: "دکتر براون options" }),
  p({ name: "دستگاه استریل شیشه شیر فیلیپس اونت", slug: "philips-avent-sterilizer", sku: "PHI-AVS", brand: "Philips", category: "baby-gear", price: 3800000, discount: 6, stock: 9, short: "دستگاه استریل شیشه شیر فیلیپس اونت.", hook: "استریل آسان و ظرفیت مناسب", tags: ["کودک"], imageKey: "اونت استریل" }),
  p({ name: "تب‌سنج کودک بیورر مدل FT15", slug: "beurer-ft15", sku: "BEU-FT15", brand: "Beurer", category: "baby-gear", price: 950000, discount: 8, stock: 22, short: "تب‌سنج کودک بیورر با اندازه‌گیری سریع.", hook: "اندازه‌گیری سریع و ایمن", tags: ["کودک", "سلامت"], imageKey: "ft15" }),
  p({ name: "تشک بازی کودک مدل موزیکال", slug: "musical-play-mat", sku: "GEN-PMAT", brand: "متفرقه", category: "baby-gear", price: 1200000, discount: 9, stock: 15, short: "تشک بازی کودک موزیکال برای سرگرمی و تحرک.", hook: "سرگرمی و تحرک کودک", tags: ["کودک", "اسباب‌بازی"], imageKey: "play mat" }),

  /* ===== خانه، اداری و لوازم کاربردی ===== */
  p({ name: "چراغ مطالعه شیائومی مدل Mi LED Desk Lamp", slug: "xiaomi-mi-led-desk-lamp", sku: "XIA-DL", brand: "Xiaomi", category: "lighting", price: 1500000, discount: 7, stock: 18, short: "چراغ مطالعه شیائومی با نور قابل تنظیم.", hook: "نور قابل تنظیم و طراحی ساده", tags: ["روشنایی", "شیائومی"], imageKey: "mi led desk lamp" }),
  p({ name: "چراغ مطالعه گیره‌ای شیائومی مدل MJTD01YL", slug: "xiaomi-mjtd01yl-clip-lamp", sku: "XIA-MJTD", brand: "Xiaomi", category: "lighting", price: 1200000, discount: 8, stock: 16, short: "چراغ مطالعه گیره‌ای شیائومی با نور ملایم.", hook: "نصب آسان و نور ملایم", tags: ["روشنایی", "شیائومی"], imageKey: "mjtd01yl" }),
  p({ name: "محافظ برق هادرون مدل P103", slug: "hadron-p103", sku: "HAD-P103", brand: "Hadron", category: "electrical", price: 350000, discount: 10, stock: 35, short: "محافظ برق هادرون با چند خروجی و محافظت اضافه‌ولتاژ.", hook: "چند خروجی و محافظت از وسایل", tags: ["برق"], imageKey: "p103" }),
  p({ name: "محافظ برق پارت الکتریک مدل PE736", slug: "part-electric-pe736", sku: "PE-736", brand: "Part Electric", category: "electrical", price: 420000, discount: 8, stock: 28, short: "محافظ برق پارت الکتریک با طراحی ایمن.", hook: "طراحی ایمن و استفاده خانگی", tags: ["برق"], imageKey: "pe 736" }),
  p({ name: "چندراهی برق تسکو مدل TPS 534", slug: "tesco-tps-534", sku: "TES-534", brand: "Tesco", category: "electrical", price: 280000, discount: 12, stock: 40, short: "چندراهی برق تسکو با چند پریز و کلید.", hook: "چند پریز و کلید جداگانه", tags: ["برق"], imageKey: "tps 534" }),
  p({ name: "مودم روتر تی‌پی‌لینک مدل TD-W8961N", slug: "tp-link-td-w8961n", sku: "TPL-W8961", brand: "TP-Link", category: "network", price: 1800000, discount: 7, stock: 14, short: "مودم روتر تی‌پی‌لینک با اتصال ADSL و وای‌فای.", hook: "اتصال ADSL و وای‌فای پایدار", tags: ["شبکه", "مودم"], imageKey: "td-w8961n" }),
  p({ name: "مودم روتر تی‌پی‌لینک مدل Archer VR400", slug: "tp-link-archer-vr400", sku: "TPL-VR400", brand: "TP-Link", category: "network", price: 3200000, discount: 6, stock: 10, short: "مودم روتر تی‌پی‌لینک با وای‌فای پرسرعت.", hook: "وای‌فای پرسرعت و پوشش مناسب", tags: ["شبکه", "مودم", "پیشنهادی"], imageKey: "archer vr400" }),
  p({ name: "مودم همراه ایرانسل مدل FD-M60", slug: "irancell-fd-m60", sku: "IRC-FDM60", brand: "Irancell", category: "network", price: 2200000, discount: 8, stock: 17, short: "مودم همراه ایرانسل با اتصال سریع اینترنت.", hook: "اینترنت همراه و حمل آسان", tags: ["شبکه", "مودم"], imageKey: "fd-m60" }),
  p({ name: "مودم همراه دی‌لینک مدل DWR-930M", slug: "d-link-dwr-930m", sku: "DLK-930M", brand: "D-Link", category: "network", price: 2800000, discount: 7, stock: 12, short: "مودم همراه دی‌لینک با باتری و وای‌فای.", hook: "باتری داخلی و اتصال همراه", tags: ["شبکه", "مودم"], imageKey: "dwr-930m" }),
  p({ name: "پرینتر اچ‌پی مدل LaserJet M111w", slug: "hp-laserjet-m111w", sku: "HP-M111W", brand: "HP", category: "printers", price: 8500000, discount: 6, stock: 8, short: "پرینتر لیزری اچ‌پی با چاپ سیاه‌وسفید و اتصال بی‌سیم.", hook: "چاپ لیزری و اتصال بی‌سیم", tags: ["چاپگر", "اداری"], imageKey: "laserjet m111" }),
  p({ name: "پرینتر کانن مدل PIXMA G3411", slug: "canon-pixma-g3411", sku: "CAN-G3411", brand: "Canon", category: "printers", price: 12000000, discount: 5, stock: 7, short: "پرینتر جوهرافشان کانن با مخزن جوهر و چاپ رنگی.", hook: "مخزن جوهر و چاپ رنگی", tags: ["چاپگر", "اداری"], imageKey: "g3411" }),
  p({ name: "صندلی اداری نیلپر مدل OCT 511", slug: "neelpar-oct-511", sku: "NEE-511", brand: "Neelpar", category: "office-furniture", price: 12000000, discount: 6, stock: 9, short: "صندلی اداری نیلپر با پشتیبانی مناسب و تنظیم ارتفاع.", hook: "تنظیم ارتفاع و پشتیبانی مناسب", tags: ["اداری"], imageKey: "oct 511" }),
  p({ name: "صندلی گیمینگ دی‌ایکس‌ریسر مدل Formula", slug: "dxracer-formula", sku: "DXR-FORM", brand: "DXRacer", category: "office-furniture", price: 18000000, discount: 5, stock: 6, short: "صندلی گیمینگ دی‌ایکس‌ریسر با طراحی ارگونومیک.", hook: "طراحی ارگونومیک و راحتی طولانی", tags: ["اداری", "گیمینگ"], imageKey: "formula" }),
  p({ name: "میز تحریر تاشو مدل کم‌جا", slug: "folding-desk-compact", sku: "GEN-DESK", brand: "متفرقه", category: "office-furniture", price: 4500000, discount: 8, stock: 11, short: "میز تحریر تاشو مناسب فضاهای کم‌جا.", hook: "جمع‌وجور و مناسب خانه", tags: ["اداری"], imageKey: "folding desk" }),
  p({ name: "ست ظروف آشپزخانه چدن عروس", slug: "aroos-cast-iron-set", sku: "ARO-CI", brand: "Aroos", category: "cookware", price: 3800000, discount: 7, stock: 12, short: "ست ظروف چدن عروس برای پخت‌وپز و سرو.", hook: "پخت یکنواخت و طراحی زیبا", tags: ["ظروف", "آشپزخانه"], imageKey: "چدن عروس" }),
  p({ name: "سرویس قابلمه زرساب مدل گرانیت", slug: "zarsab-granite-pot-set", sku: "ZAR-GR", brand: "Zarsab", category: "cookware", price: 5500000, discount: 6, stock: 10, short: "سرویس قابلمه زرساب با پوشش گرانیتی.", hook: "پوشش گرانیتی و پخت آسان", tags: ["ظروف", "آشپزخانه"], imageKey: "زرساب granite" }),
  p({ name: "سرویس قاشق و چنگال ناب استیل", slug: "nab-steel-cutlery-set", sku: "NAB-CUT", brand: "Nab Steel", category: "cookware", price: 2800000, discount: 8, stock: 15, short: "سرویس قاشق و چنگال ناب استیل برای پذیرایی.", hook: "استیل مقاوم و طراحی ساده", tags: ["ظروف"], imageKey: "ناب استیل" }),
  p({ name: "جارو دستی و خاک‌انداز لیمون", slug: "limon-hand-broom", sku: "LIM-BR", brand: "Limon", category: "home-organization", price: 350000, discount: 10, stock: 34, short: "جارو دستی و خاک‌انداز لیمون برای نظافت روزمره.", hook: "نظافت سریع و حمل آسان", tags: ["نظم‌دهی"], imageKey: "لیمون جارو" }),
  p({ name: "سطل زباله پدالی لیمون", slug: "limon-pedal-trash", sku: "LIM-TR", brand: "Limon", category: "home-organization", price: 650000, discount: 9, stock: 26, short: "سطل زباله پدالی لیمون با درب و مخزن مناسب.", hook: "درب پدالی و استفاده بهداشتی", tags: ["نظم‌دهی"], imageKey: "لیمون سطل" }),
  p({ name: "نظم‌دهنده کشو لیمون مدل چندخانه", slug: "limon-drawer-organizer", sku: "LIM-DR", brand: "Limon", category: "home-organization", price: 280000, discount: 12, stock: 38, short: "نظم‌دهنده کشو لیمون با خانه‌های متعدد.", hook: "چندخانه و نظم‌دهی آسان", tags: ["نظم‌دهی"], imageKey: "لیمون نظم" }),
]

/**
 * Final 100-product seed selection. Every slug below has at least one verified
 * local image in `product-images.ts`; the remaining researched models stay in
 * the pool but are intentionally not seeded to keep the catalog at 100.
 */
const SELECTED_PRODUCT_SLUGS = new Set([
  "samsung-galaxy-a15-128",
  "samsung-galaxy-a16-128",
  "samsung-galaxy-a17-128",
  "samsung-galaxy-a25-256",
  "samsung-galaxy-a35-256",
  "samsung-galaxy-a55-256",
  "samsung-galaxy-s24-fe-256",
  "samsung-galaxy-s25-256",
  "xiaomi-redmi-note-13-256",
  "xiaomi-redmi-note-13-pro-256",
  "xiaomi-redmi-note-14-256",
  "xiaomi-redmi-note-14-pro-256",
  "xiaomi-poco-x6-pro-512",
  "xiaomi-poco-x7-pro-256",
  "xiaomi-redmi-14c-256",
  "apple-iphone-13-128",
  "apple-iphone-14-128",
  "apple-iphone-15-128",
  "xiaomi-redmi-pad-se",
  "samsung-galaxy-tab-a9-plus",
  "anker-soundcore-r50i",
  "anker-soundcore-life-q30",
  "qcy-t13-anc",
  "apple-airpods-pro-2",
  "samsung-galaxy-buds-fe",
  "samsung-galaxy-watch-7",
  "xiaomi-redmi-watch-4",
  "xiaomi-redmi-watch-5-active",
  "anker-a1257-10000",
  "samsung-ep-t2510",
  "anker-323-charger",
  "anker-powerline-iii-usb-c",
  "jbl-flip-6",
  "asus-vivobook-15-x1504",
  "asus-vivobook-16-x1605",
  "asus-rog-strix-g16",
  "lenovo-ideapad-slim-3",
  "lenovo-ideapad-slim-5",
  "lenovo-loq-15",
  "lenovo-legion-5",
  "hp-victus-15",
  "lg-24mp400",
  "samsung-essential-monitor-s3",
  "asus-tuf-vg249q1a",
  "logitech-k120",
  "logitech-k380",
  "logitech-m185",
  "logitech-g102",
  "wd-blue-sn580-1tb",
  "pars-khazar-vc-2200w",
  "philips-fc9170",
  "lg-f4v5",
  "samsung-ww80",
  "philips-dst5040",
  "lg-55ur8000",
  "xiaomi-air-purifier-4-lite",
  "soft-water-ro",
  "pars-khazar-4010",
  "pars-khazar-fh2000p",
  "butan-b3115",
  "philips-hd9270",
  "ninja-af160",
  "gosonic-gaf-879",
  "delonghi-ec685",
  "nova-ncm-128exps",
  "delonghi-kg79",
  "panasonic-mx-ex1081",
  "pars-khazar-tiger",
  "philips-hr7320",
  "bosch-twk3a011",
  "philips-hd2581",
  "moulinex-dpa141",
  "may-smart-defense-spf50",
  "may-tinted-spf50",
  "the-ordinary-niacinamide-10",
  "the-ordinary-hyaluronic-2",
  "balance-vitamin-c-serum",
  "avene-cicalfate",
  "la-roche-posay-cicaplast",
  "folica-strengthening-shampoo",
  "philips-mg3710",
  "philips-s1121",
  "braun-series-3-300s",
  "remington-d5210",
  "philips-bhs375",
  "oral-b-vitality",
  "omron-m2",
  "beurer-bm27",
  "mec-us424",
  "stanley-quencher",
  "uno-game",
  "beurer-ft15",
  "hadron-p103",
  "tp-link-td-w8961n",
  "d-link-dwr-930m",
  "hp-laserjet-m111w",
  "dxracer-formula",
  "nab-steel-cutlery-set",
  "limon-hand-broom",
  "limon-pedal-trash",
])

export const catalogProducts: CatalogProduct[] = catalogProductPool.filter((product) =>
  SELECTED_PRODUCT_SLUGS.has(product.slug)
)

if (catalogProducts.length !== SELECTED_PRODUCT_SLUGS.size) {
  throw new Error(
    `Catalog selection mismatch: ${catalogProducts.length} products for ${SELECTED_PRODUCT_SLUGS.size} slugs`
  )
}

