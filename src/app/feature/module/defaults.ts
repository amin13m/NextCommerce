import type { ModuleDefinition, ModuleId } from "./types"

/**
 * Availability controls are deliberately coarse: they describe whether a
 * business area is offered at all. They are not permissions and never grant
 * access. A module that is enabled is still only visible to staff who hold the
 * matching permission key.
 */
export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    id: "products",
    title: "محصولات",
    description: "کاتالوگ محصولات، تنوع‌ها و قیمت‌گذاری.",
    dependencies: [],
  },
  {
    id: "categories",
    title: "دسته‌بندی‌ها",
    description: "ساختار درختی دسته‌بندی فروشگاه.",
    dependencies: [],
  },
  {
    id: "brands",
    title: "برندها",
    description: "برندهای محصولات، لوگو و اطلاعات سئو.",
    dependencies: [],
  },
  {
    id: "tags",
    title: "برچسب‌ها",
    description: "برچسب‌های محصولات و فیلترهای فروشگاه.",
    dependencies: [],
  },
  {
    id: "inventory",
    title: "موجودی",
    description: "کنترل موجودی، رسید و شمارش انبار.",
    dependencies: ["products"],
  },
  {
    id: "warehouses",
    title: "انبارها",
    description: "انبارها و محل نگهداری کالا.",
    dependencies: [],
  },
  {
    id: "orders",
    title: "سفارش‌ها",
    description: "ثبت، پردازش و پیگیری سفارش‌های مشتریان.",
    dependencies: ["products", "customers"],
  },
  {
    id: "customers",
    title: "مشتریان",
    description: "حساب مشتریان، آدرس‌ها، یادداشت‌ها و کیف پول.",
    dependencies: [],
  },
  {
    id: "payments",
    title: "پرداخت‌ها",
    description: "تراکنش‌های درگاه و پرداخت در محل.",
    dependencies: ["orders"],
  },
  {
    id: "fulfillment",
    title: "آماده‌سازی سفارش",
    description: "جریان برداشت، بسته‌بندی و ارسال سفارش.",
    dependencies: ["orders", "inventory", "warehouses"],
  },
  {
    id: "courier",
    title: "پیک",
    description: "تخصیص و پیگیری ارسال با پیک.",
    dependencies: ["fulfillment"],
  },
  {
    id: "discounts",
    title: "تخفیف‌ها و کدها",
    description: "کدهای تخفیف درصدی و محدودیت‌های استفاده.",
    dependencies: [],
  },
  {
    id: "reviews",
    title: "نظرات",
    description: "نظرات محصولات، بررسی و نمایش در فروشگاه.",
    dependencies: ["products"],
  },
  {
    id: "questions",
    title: "پرسش و پاسخ محصولات",
    description: "پرسش‌های مشتریان، پاسخ کارکنان و تاریخچه پاسخ‌ها.",
    dependencies: ["products", "customers"],
  },
  {
    id: "media",
    title: "کتابخانه رسانه",
    description: "بارگذاری و مدیریت تصاویر محصول و محتوا.",
    dependencies: [],
  },
  {
    id: "messages",
    title: "پیام‌ها و پشتیبانی",
    description: "صندوق پیام تماس و تاریخچه پاسخ‌ها.",
    dependencies: [],
  },
  {
    id: "reports",
    title: "گزارش‌ها",
    description: "گزارش فروش، پرداخت، موجودی و خروجی CSV.",
    dependencies: [],
  },
  {
    id: "content",
    title: "محتوا و بنرها",
    description: "بنرهای هدر و تبلیغاتی صفحه اصلی.",
    dependencies: ["media"],
  },
  {
    id: "notifications",
    title: "اعلان‌ها",
    description: "اعلان‌های عملیاتی کارکنان.",
    dependencies: [],
  },
  {
    id: "tasks",
    title: "وظایف",
    description: "وظایف تخصیص‌یافته به کارکنان و نقش‌ها.",
    dependencies: [],
  },
  {
    id: "staff",
    title: "کارکنان",
    description: "حساب‌های کارکنان و نقش‌های آن‌ها.",
    dependencies: [],
  },
  {
    id: "roles",
    title: "نقش‌ها و دسترسی‌ها",
    description: "نقش‌های سفارشی و ماتریس مجوزها.",
    dependencies: ["staff"],
  },
  {
    id: "settings",
    title: "تنظیمات فروشگاه",
    description: "پیکربندی عمومی، پرداخت، ارسال و امنیت.",
    dependencies: [],
  },
  {
    id: "audit",
    title: "سوابق حسابرسی",
    description: "گزارش تغییرات و اقدامات کارکنان.",
    dependencies: [],
  },
]

export const MODULE_MAP = new Map<ModuleId, ModuleDefinition>(
  MODULE_DEFINITIONS.map((definition) => [definition.id, definition])
)

export function isModuleId(value: string): value is ModuleId {
  return MODULE_MAP.has(value as ModuleId)
}
