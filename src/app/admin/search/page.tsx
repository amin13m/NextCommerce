import Link from "next/link"
import { Search } from "lucide-react"

import { Button, Input } from "@/components/ui"
import { EmptyState, PageHeader } from "@/components/admin/ui"

import { hasPermission, requireAdmin } from "@/app/feature/auth/auth"
import {
  searchBrands,
  searchCoupons,
  searchCustomers,
  searchMessages,
  searchOrders,
  searchProducts,
  searchReviews,
  searchTags,
  type SearchHit,
} from "@/app/feature/search/repository"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function AdminSearchPage({ searchParams }: PageProps) {
  const user = await requireAdmin()
  const params = await searchParams
  const term = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? ""

  const groups: Array<{ title: string; hits: SearchHit[] }> = []

  if (term.length >= 2) {
    const requests: Array<Promise<void>> = []

    const add = (
      permission: string,
      title: string,
      run: (value: string) => Promise<SearchHit[]>
    ) => {
      if (!hasPermission(user, permission)) return

      requests.push(
        run(term).then((hits) => {
          if (hits.length > 0) groups.push({ title, hits })
        })
      )
    }

    add("orders.view", "سفارش‌ها", searchOrders)
    add("products.view", "محصولات", searchProducts)
    add("customers.view", "مشتریان", searchCustomers)
    add("discounts.view", "کدهای تخفیف", searchCoupons)
    add("messages.view", "پیام‌ها", searchMessages)
    add("reviews.view", "نظرات", searchReviews)
    add("brands.view", "برندها", searchBrands)
    add("tags.view", "برچسب‌ها", searchTags)

    await Promise.allSettled(requests)
  }

  const total = groups.reduce((sum, group) => sum + group.hits.length, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="جستجوی سراسری"
        description="جستجو فقط در بخش‌هایی انجام می‌شود که دسترسی آن را دارید."
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto]"
      >
        <div className="relative">
          <label htmlFor="q" className="sr-only">
            عبارت جستجو
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="q"
            name="q"
            defaultValue={term}
            autoFocus
            placeholder="شماره سفارش، نام مشتری، محصول، کد تخفیف…"
            className="pr-10"
          />
        </div>

        <Button type="submit">جستجو</Button>
      </form>

      {term.length < 2 ? (
        <p className="rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
          برای شروع حداقل ۲ نویسه وارد کنید.
        </p>
      ) : total === 0 ? (
        <EmptyState
          icon={<Search size={24} />}
          title="نتیجه‌ای یافت نشد"
          description={`برای عبارت «${term}» در بخش‌های مجاز نتیجه‌ای وجود ندارد.`}
        />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {formatNumber(total)} نتیجه در {formatNumber(groups.length)} بخش
          </p>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {groups.map((group) => (
              <section
                key={group.title}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                <h2 className="border-b border-border p-4 font-bold text-foreground">
                  {group.title}
                </h2>

                <ul>
                  {group.hits.map((hit) => (
                    <li key={`${group.title}-${hit.id}`}>
                      <Link
                        href={hit.href}
                        className="block border-b border-border px-4 py-3 transition-colors last:border-0 hover:bg-muted/50"
                      >
                        <p className="text-sm font-semibold text-foreground">
                          {hit.title}
                        </p>
                        {hit.subtitle && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {hit.subtitle}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
