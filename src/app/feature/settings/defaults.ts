import type {
  SettingFieldDefinition,
  SettingsSectionDefinition,
  SettingsSectionId,
} from "./types"

const generalFields: SettingFieldDefinition[] = [
  {
    key: "general.storeName",
    field: "storeName",
    label: "نام فروشگاه",
    description: "نامی که در فروشگاه، پرداخت و اعلان‌ها نمایش داده می‌شود.",
    type: "text",
    defaultValue: "فروشگاه آنلاین",
    maxLength: 80,
    required: true,
    isPublic: true,
  },
  {
    key: "general.tagline",
    field: "tagline",
    label: "شعار فروشگاه",
    type: "text",
    defaultValue: "خرید آسان، مطمئن و سریع",
    maxLength: 160,
    isPublic: true,
  },
  {
    key: "general.logoUrl",
    field: "logoUrl",
    label: "نشانی لوگو",
    description: "مسیر نسبی فایل یا نشانی کامل تصویر لوگو.",
    type: "url",
    defaultValue: "",
    maxLength: 300,
    placeholder: "/uploads/logo.png",
    isPublic: true,
  },
  {
    key: "general.supportEmail",
    field: "supportEmail",
    label: "ایمیل پشتیبانی",
    type: "email",
    defaultValue: "support@store.local",
    maxLength: 120,
    isPublic: true,
  },
  {
    key: "general.supportPhone",
    field: "supportPhone",
    label: "تلفن پشتیبانی",
    type: "tel",
    defaultValue: "02100000000",
    maxLength: 30,
    isPublic: true,
  },
  {
    key: "general.supportHours",
    field: "supportHours",
    label: "ساعات پاسخ‌گویی",
    type: "text",
    defaultValue: "شنبه تا پنجشنبه، ۹ تا ۱۸",
    maxLength: 120,
    isPublic: true,
  },
  {
    key: "general.address",
    field: "address",
    label: "نشانی فروشگاه",
    type: "textarea",
    defaultValue: "",
    maxLength: 500,
    isPublic: true,
  },
  {
    key: "general.currency",
    field: "currency",
    label: "واحد پول",
    type: "select",
    defaultValue: "IRT",
    options: [{ value: "IRT", label: "تومان" }],
    isPublic: true,
  },
  {
    key: "general.timezone",
    field: "timezone",
    label: "منطقه زمانی",
    type: "select",
    defaultValue: "Asia/Tehran",
    options: [
      { value: "Asia/Tehran", label: "تهران (Asia/Tehran)" },
      { value: "UTC", label: "UTC" },
    ],
    isPublic: true,
  },
  {
    key: "general.language",
    field: "language",
    label: "زبان فروشگاه",
    type: "select",
    defaultValue: "fa",
    options: [{ value: "fa", label: "فارسی" }],
    isPublic: true,
  },
  {
    key: "general.storeOpen",
    field: "storeOpen",
    label: "فروشگاه باز است",
    description:
      "وقتی غیرفعال باشد، صفحه تسویه‌حساب و ثبت سفارش جدید مسدود می‌شود. سفارش‌های قبلی معتبر می‌مانند.",
    type: "boolean",
    defaultValue: true,
    isPublic: true,
  },
  {
    key: "general.storeClosedMessage",
    field: "storeClosedMessage",
    label: "پیام بسته بودن فروشگاه",
    type: "textarea",
    defaultValue:
      "فروشگاه موقتاً بسته است. لطفاً بعداً مراجعه کنید یا با پشتیبانی تماس بگیرید.",
    maxLength: 500,
    isPublic: true,
  },
]

const storeFields: SettingFieldDefinition[] = [
  {
    key: "store.legalName",
    field: "legalName",
    label: "نام حقوقی",
    type: "text",
    defaultValue: "",
    maxLength: 120,
    isPublic: true,
  },
  {
    key: "store.about",
    field: "about",
    label: "درباره فروشگاه",
    type: "textarea",
    defaultValue: "",
    maxLength: 2000,
    isPublic: true,
  },
  {
    key: "store.registrationNumber",
    field: "registrationNumber",
    label: "شماره ثبت",
    type: "text",
    defaultValue: "",
    maxLength: 60,
  },
  {
    key: "store.taxId",
    field: "taxId",
    label: "شناسه مالیاتی",
    type: "text",
    defaultValue: "",
    maxLength: 60,
  },
  {
    key: "store.instagram",
    field: "instagram",
    label: "اینستاگرام",
    type: "text",
    defaultValue: "",
    maxLength: 200,
    isPublic: true,
  },
  {
    key: "store.telegram",
    field: "telegram",
    label: "تلگرام",
    type: "text",
    defaultValue: "",
    maxLength: 200,
    isPublic: true,
  },
  {
    key: "store.whatsapp",
    field: "whatsapp",
    label: "واتس‌اپ",
    type: "text",
    defaultValue: "",
    maxLength: 200,
    isPublic: true,
  },
  {
    key: "store.returnPolicy",
    field: "returnPolicy",
    label: "خلاصه سیاست بازگشت کالا",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
    isPublic: true,
  },
  {
    key: "store.privacyPolicy",
    field: "privacyPolicy",
    label: "خلاصه سیاست حفظ حریم خصوصی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
    isPublic: true,
  },
]

const paymentFields: SettingFieldDefinition[] = [
  {
    key: "payment.cod.enabled",
    field: "codEnabled",
    label: "پرداخت در محل فعال باشد",
    description:
      "غیرفعال‌سازی فقط سفارش‌های جدید را مسدود می‌کند و سفارش‌ها و پرداخت‌های تاریخی را تغییر نمی‌دهد.",
    type: "boolean",
    defaultValue: true,
    isPublic: true,
  },
  {
    key: "payment.cod.label",
    field: "codLabel",
    label: "نام نمایشی پرداخت در محل",
    type: "text",
    defaultValue: "پرداخت در محل",
    maxLength: 80,
    required: true,
    isPublic: true,
  },
  {
    key: "payment.cod.description",
    field: "codDescription",
    label: "توضیح پرداخت در محل",
    type: "textarea",
    defaultValue:
      "مبلغ سفارش هنگام تحویل دریافت می‌شود. نام کامل، موبایل معتبر و آدرس تحویل باید کامل باشد.",
    maxLength: 500,
    isPublic: true,
  },
  {
    key: "payment.cod.priority",
    field: "codPriority",
    label: "اولویت نمایش",
    description: "عدد کوچک‌تر زودتر نمایش داده می‌شود.",
    type: "number",
    defaultValue: 1,
    min: 0,
    max: 100,
  },
  {
    key: "payment.cod.minAmount",
    field: "codMinAmount",
    label: "حداقل مبلغ سفارش",
    description: "صفر یعنی بدون حداقل.",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1_000_000_000,
    unit: "تومان",
  },
  {
    key: "payment.cod.maxAmount",
    field: "codMaxAmount",
    label: "حداکثر مبلغ سفارش",
    description: "صفر یعنی بدون حداکثر.",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1_000_000_000,
    unit: "تومان",
  },
  {
    key: "payment.online.enabled",
    field: "onlineEnabled",
    label: "پرداخت آنلاین فعال باشد",
    description:
      "غیرفعال‌سازی فقط سفارش‌های جدید را مسدود می‌کند. سفارش‌های آنلاین قبلی همچنان قابل مشاهده و پیگیری هستند.",
    type: "boolean",
    defaultValue: true,
    isPublic: true,
  },
  {
    key: "payment.online.label",
    field: "onlineLabel",
    label: "نام نمایشی پرداخت آنلاین",
    type: "text",
    defaultValue: "پرداخت آنلاین",
    maxLength: 80,
    required: true,
    isPublic: true,
  },
  {
    key: "payment.online.description",
    field: "onlineDescription",
    label: "توضیح پرداخت آنلاین",
    type: "textarea",
    defaultValue:
      "پرداخت از طریق درگاه امن انجام می‌شود و پس از تأیید، سفارش وارد پردازش می‌شود.",
    maxLength: 500,
    isPublic: true,
  },
  {
    key: "payment.online.priority",
    field: "onlinePriority",
    label: "اولویت نمایش",
    description: "عدد کوچک‌تر زودتر نمایش داده می‌شود.",
    type: "number",
    defaultValue: 2,
    min: 0,
    max: 100,
  },
  {
    key: "payment.online.minAmount",
    field: "onlineMinAmount",
    label: "حداقل مبلغ سفارش",
    description: "صفر یعنی بدون حداقل.",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1_000_000_000,
    unit: "تومان",
  },
  {
    key: "payment.online.maxAmount",
    field: "onlineMaxAmount",
    label: "حداکثر مبلغ سفارش",
    description: "صفر یعنی بدون حداکثر.",
    type: "number",
    defaultValue: 0,
    min: 0,
    max: 1_000_000_000,
    unit: "تومان",
  },
  {
    key: "payment.online.provider",
    field: "onlineProvider",
    label: "درگاه پرداخت",
    description:
      "در این نسخه تنها درگاه آزمایشی ثبت شده است. کلیدها و اسرار درگاه فقط از طریق متغیرهای محیطی سمت سرور خوانده می‌شوند و در پایگاه داده یا رابط کاربری ذخیره نمی‌شوند.",
    type: "select",
    defaultValue: "mock",
    options: [{ value: "mock", label: "درگاه آزمایشی (mock)" }],
    readOnly: true,
  },
  {
    key: "payment.note",
    field: "note",
    label: "یادداشت داخلی پرداخت",
    description: "این یادداشت به مشتری نمایش داده نمی‌شود.",
    type: "textarea",
    defaultValue: "",
    maxLength: 500,
  },
]

const shippingFields: SettingFieldDefinition[] = [
  {
    key: "shipping.carrierName",
    field: "carrierName",
    label: "نام شرکت حمل",
    type: "text",
    defaultValue: "پست پیشتاز",
    maxLength: 120,
    isPublic: true,
  },
  {
    key: "shipping.deliveryTime",
    field: "deliveryTime",
    label: "زمان تقریبی تحویل",
    type: "text",
    defaultValue: "۲ تا ۴ روز کاری",
    maxLength: 120,
    isPublic: true,
  },
  {
    key: "shipping.shippingNote",
    field: "shippingNote",
    label: "توضیح ارسال",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
    isPublic: true,
  },
  {
    key: "shipping.packagingNote",
    field: "packagingNote",
    label: "توضیح بسته‌بندی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
    isPublic: true,
  },
  {
    key: "shipping.returnsNote",
    field: "returnsNote",
    label: "توضیح مرجوعی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
    isPublic: true,
  },
]

const orderFields: SettingFieldDefinition[] = [
  {
    key: "order.customerCancellationEnabled",
    field: "customerCancellationEnabled",
    label: "مشتری بتواند سفارش را لغو کند",
    description:
      "مشتری فقط تا پیش از ارسال سفارش می‌تواند لغو کند. این تنظیم همان بازه مجاز فعلی را کنترل می‌کند.",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "order.adminCancellationEnabled",
    field: "adminCancellationEnabled",
    label: "مدیر بتواند سفارش را لغو کند",
    description:
      "لغو مدیر همچنان موجودی را آزاد و وضعیت پرداخت را به‌صورت امن نهایی می‌کند.",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "order.codAdminConfirmationEnabled",
    field: "codAdminConfirmationEnabled",
    label: "تأیید سفارش‌های پرداخت در محل توسط مدیر",
    description:
      "در صورت غیرفعال بودن، سفارش COD در وضعیت در انتظار پرداخت می‌ماند و مدیر نمی‌تواند آن را به پردازش ببرد.",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "order.processingNote",
    field: "processingNote",
    label: "راهنمای پردازش سفارش",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
  {
    key: "order.codCollectionNote",
    field: "codCollectionNote",
    label: "راهنمای دریافت وجه در محل",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
]

const inventoryFields: SettingFieldDefinition[] = [
  {
    key: "inventory.lowStockThreshold",
    field: "lowStockThreshold",
    label: "آستانه کم‌موجودی",
    description:
      "محصولاتی که موجودی آن‌ها بین ۱ تا این عدد باشد کم‌موجود محسوب می‌شوند. داشبورد و صفحه موجودی از همین مقدار استفاده می‌کنند.",
    type: "number",
    defaultValue: 10,
    min: 1,
    max: 100_000,
    unit: "عدد",
  },
  {
    key: "inventory.requireAdjustmentReason",
    field: "requireAdjustmentReason",
    label: "ثبت دلیل برای اصلاح دستی موجودی الزامی باشد",
    type: "boolean",
    defaultValue: false,
  },
  {
    key: "inventory.outOfStockBehavior",
    field: "outOfStockBehavior",
    label: "رفتار محصول ناموجود",
    description:
      "در معماری فعلی، محصول ناموجود از سبد خرید حذف/غیرفعال می‌شود و ثبت سفارش مسدود است. این مقدار فقط برای شفافیت نمایش داده می‌شود.",
    type: "select",
    defaultValue: "block",
    options: [{ value: "block", label: "مسدود کردن فروش (رفتار فعلی)" }],
    readOnly: true,
  },
  {
    key: "inventory.reserveOnOrder",
    field: "reserveOnOrder",
    label: "رزرو موجودی هنگام ثبت سفارش",
    description:
      "موجودی در همان تراکنش ثبت سفارش رزرو می‌شود و با لغو سفارش آزاد می‌شود.",
    type: "boolean",
    defaultValue: true,
    readOnly: true,
  },
  {
    key: "inventory.lowStockNote",
    field: "lowStockNote",
    label: "یادداشت کم‌موجودی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
  {
    key: "inventory.fulfillmentNote",
    field: "fulfillmentNote",
    label: "راهنمای تأمین و آماده‌سازی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
]

const notificationFields: SettingFieldDefinition[] = [
  {
    key: "notifications.orderCreated",
    field: "orderCreated",
    label: "اعلان سفارش جدید",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "notifications.paymentFailed",
    field: "paymentFailed",
    label: "اعلان پرداخت ناموفق",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "notifications.lowStock",
    field: "lowStock",
    label: "اعلان کم‌موجودی",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "notifications.settingsChanged",
    field: "settingsChanged",
    label: "اعلان تغییر تنظیمات",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "notifications.emailEnabled",
    field: "emailEnabled",
    label: "ارسال ایمیل فعال باشد",
    description:
      "در این نسخه سرویس ارسال ایمیل متصل نیست؛ این گزینه ترجیح ذخیره‌شده برای مرحله اتصال سرویس اعلان است.",
    type: "boolean",
    defaultValue: false,
  },
  {
    key: "notifications.adminEmail",
    field: "adminEmail",
    label: "ایمیل دریافت اعلان‌ها",
    type: "email",
    defaultValue: "admin@store.local",
    maxLength: 120,
  },
  {
    key: "notifications.note",
    field: "note",
    label: "یادداشت اعلان‌ها",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
]

const securityFields: SettingFieldDefinition[] = [
  {
    key: "security.minPasswordLength",
    field: "minPasswordLength",
    label: "حداقل طول رمز عبور",
    description: "این مقدار در ثبت‌نام و تغییر رمز عبور اعمال می‌شود.",
    type: "number",
    defaultValue: 6,
    min: 6,
    max: 40,
    unit: "کاراکتر",
  },
  {
    key: "security.requireComplexPassword",
    field: "requireComplexPassword",
    label: "رمز عبور شامل حرف و رقم باشد",
    type: "boolean",
    defaultValue: false,
  },
  {
    key: "security.allowRegistration",
    field: "allowRegistration",
    label: "ثبت‌نام مشتریان فعال باشد",
    description:
      "غیرفعال‌سازی فقط ثبت‌نام جدید را می‌بندد و ورود کاربران موجود را تحت تأثیر قرار نمی‌دهد.",
    type: "boolean",
    defaultValue: true,
  },
  {
    key: "security.sessionDays",
    field: "sessionDays",
    label: "مدت اعتبار نشست",
    description: "پس از ورود، نشست و کوکی احراز هویت تا این تعداد روز معتبر است.",
    type: "number",
    defaultValue: 7,
    min: 1,
    max: 30,
    unit: "روز",
  },
  {
    key: "security.notice",
    field: "notice",
    label: "یادداشت امنیتی",
    type: "textarea",
    defaultValue: "",
    maxLength: 1000,
  },
]

export const SETTINGS_SECTIONS: SettingsSectionDefinition[] = [
  {
    id: "general",
    title: "تنظیمات عمومی",
    description:
      "هویت فروشگاه، اطلاعات تماس، واحد پول، منطقه زمانی، زبان و وضعیت باز بودن فروشگاه.",
    kind: "form",
    fields: generalFields,
  },
  {
    id: "store",
    title: "اطلاعات فروشگاه",
    description:
      "اطلاعات حقوقی و محتوای معرفی فروشگاه که در صفحات عمومی قابل استفاده است.",
    kind: "form",
    fields: storeFields,
  },
  {
    id: "payment",
    title: "پرداخت",
    description:
      "فعال‌سازی، نام نمایشی، اولویت و محدوده مبلغ روش‌های پرداخت در محل و آنلاین.",
    kind: "form",
    fields: paymentFields,
  },
  {
    id: "shipping",
    title: "ارسال و تحویل",
    description:
      "اطلاعات نمایشی ارسال، بسته‌بندی و مرجوعی. در نسخه فعلی هزینه ارسال در جمع سفارش محاسبه نمی‌شود.",
    kind: "form",
    fields: shippingFields,
  },
  {
    id: "order",
    title: "سفارش‌ها",
    description:
      "کنترل لغو سفارش و گردش پردازش سفارش‌های پرداخت در محل، بدون دور زدن یکپارچگی پرداخت و موجودی.",
    kind: "form",
    fields: orderFields,
  },
  {
    id: "inventory",
    title: "موجودی انبار",
    description:
      "آستانه کم‌موجودی، الزام دلیل اصلاح موجودی و شفافیت رفتارهای پشتیبانی‌شده انبار.",
    kind: "form",
    fields: inventoryFields,
  },
  {
    id: "staff",
    title: "کارکنان و نقش‌ها",
    description:
      "مدیریت کارکنان، نقش‌ها و ماتریس دسترسی از بخش‌های اختصاصی همین پنل.",
    kind: "staff",
    fields: [],
  },
  {
    id: "notifications",
    title: "اعلان‌ها",
    description:
      "ترجیحات اعلان‌های عملیاتی. اتصال سرویس ارسال ایمیل در این نسخه فعال نیست.",
    kind: "form",
    fields: notificationFields,
  },
  {
    id: "security",
    title: "امنیت",
    description:
      "سیاست رمز عبور، ثبت‌نام و مدت اعتبار نشست. مجوزدهی همچنان از نقش‌های پایگاه داده می‌آید.",
    kind: "form",
    fields: securityFields,
  },
  {
    id: "audit",
    title: "سوابق و فعالیت",
    description:
      "تاریخچه تغییر تنظیمات و دسترسی به سوابق کامل حسابرسی.",
    kind: "audit",
    fields: [],
  },
]

export const SETTINGS_SECTION_IDS = SETTINGS_SECTIONS.map(
  (section) => section.id
)

export const SETTINGS_SECTION_MAP = new Map<SettingsSectionId, SettingsSectionDefinition>(
  SETTINGS_SECTIONS.map((section) => [section.id, section])
)

export const SETTINGS_FIELDS = SETTINGS_SECTIONS.flatMap(
  (section) => section.fields
)

export const SETTINGS_FIELD_MAP = new Map<string, SettingFieldDefinition>(
  SETTINGS_FIELDS.map((field) => [field.key, field])
)

export function isSettingsSectionId(
  value: string
): value is SettingsSectionId {
  return SETTINGS_SECTION_MAP.has(value as SettingsSectionId)
}

export function getSettingsSection(
  id: SettingsSectionId
): SettingsSectionDefinition {
  return SETTINGS_SECTION_MAP.get(id) ?? SETTINGS_SECTIONS[0]
}

export function getSettingField(
  key: string
): SettingFieldDefinition | undefined {
  return SETTINGS_FIELD_MAP.get(key)
}
