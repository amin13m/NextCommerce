import Link from "next/link"
import {
  ArrowLeft,
  Headphones,
  Mail,
  MapPin,
  PackageSearch,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react"

import Container from "./Container"

const columns = [
  {
    title: "فروشگاه",
    icon: ShoppingBag,
    links: [
      {
        id: "all-products",
        title: "همه محصولات",
        href: "/products",
      },
      {
        id: "categories",
        title: "دسته‌بندی‌ها",
        href: "/products",
      },
      {
        id: "discounts",
        title: "تخفیف‌ها",
        href: "/products?discount=true",
      },
    ],
  },
  {
    title: "پشتیبانی",
    icon: Headphones,
    links: [
      {
        id: "contact",
        title: "تماس با ما",
        href: "/contact",
      },
      {
        id: "faq",
        title: "سوالات متداول",
        href: "/faq",
      },
      {
        id: "orders",
        title: "پیگیری سفارش",
        href: "/orders",
      },
    ],
  },
  {
    title: "اطلاعات",
    icon: ShieldCheck,
    links: [
      {
        id: "terms",
        title: "شرایط استفاده",
        href: "/terms",
      },
      {
        id: "privacy",
        title: "حریم خصوصی",
        href: "/privacy",
      },
    ],
  },
]

const features = [
  {
    id: "fast-shipping",
    icon: Truck,
    title: "ارسال سریع",
    description: "تحویل سریع سفارش‌ها",
  },
  {
    id: "secure-shopping",
    icon: ShieldCheck,
    title: "خرید امن",
    description: "پرداخت مطمئن و امن",
  },
  {
    id: "order-tracking",
    icon: PackageSearch,
    title: "پیگیری سفارش",
    description: "پیگیری آسان سفارش",
  },
]

export default function Footer() {
  return (
    <footer className="border-t border-border bg-muted/20">
      <Container>
        {/* FEATURES */}
        <div className="grid grid-cols-1 divide-y divide-border border-b border-border py-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:divide-x-reverse">
          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <div
                key={feature.id}
                className="flex items-center gap-3 px-2 py-4 sm:justify-center sm:px-4"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {feature.title}
                  </p>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* MAIN FOOTER */}
        <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)] lg:gap-8">
          {/* BRAND */}
          <div className="space-y-5">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-xl font-bold"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <ShoppingBag className="h-4 w-4" />
                </span>

                <span>Store</span>
              </Link>

              <p className="mt-3 max-w-sm text-sm leading-7 text-muted-foreground">
                تجربه‌ای ساده، سریع و مطمئن برای خرید آنلاین محصولات موردنیاز شما.
              </p>
            </div>

            {/* CONTACT */}
            <div className="space-y-2.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>تهران، ایران</span>
              </div>

              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>پشتیبانی آنلاین</span>
              </div>
            </div>

            {/* SUPPORT */}
            <Link
              href="/contact"
              className="group inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:text-foreground hover:shadow-sm"
            >
              <Headphones className="h-3.5 w-3.5 shrink-0" />

              <span>ارتباط با پشتیبانی</span>

              <ArrowLeft className="h-3 w-3 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
            </Link>
          </div>

          {/* COLUMNS */}
          {columns.map((column) => {
            const Icon = column.icon

            return (
              <div
                key={column.title}
                className="space-y-4"
              >
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" />
                  </div>

                  <h3 className="text-sm font-semibold">
                    {column.title}
                  </h3>
                </div>

                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.id}>
                      <Link
                        href={link.href}
                        className="group flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <span>{link.title}</span>

                        <ArrowLeft className="h-3 w-3 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        {/* BOTTOM */}
        <div className="flex flex-col gap-3 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Store. تمامی حقوق محفوظ است.
          </p>

          <div className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="transition-colors hover:text-foreground"
            >
              حریم خصوصی
            </Link>

            <Link
              href="/terms"
              className="transition-colors hover:text-foreground"
            >
              شرایط استفاده
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  )
}