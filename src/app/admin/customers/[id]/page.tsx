import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  MapPin,
  ShoppingBag,
  Wallet,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import CustomerStatusButton from "@/app/feature/customer/components/CustomerStatusButton"
import CustomerProfileForm from "@/app/feature/customer/components/CustomerProfileForm"
import CustomerAddressManager from "@/app/feature/customer/components/CustomerAddressManager"
import CustomerNotesPanel from "@/app/feature/customer/components/CustomerNotesPanel"
import CustomerWalletPanel from "@/app/feature/customer/components/CustomerWalletPanel"

import { getAdminCustomerDetail } from "@/app/feature/customer/service"
import { ORDER_STATUS_META } from "@/app/feature/order/types"
import {
  formatJalali,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const admin = await requirePermission("customers.view")

  const { id } = await params
  const customerId = Number(id)

  if (!Number.isInteger(customerId) || customerId <= 0) {
    notFound()
  }

  const canEdit = hasPermission(admin, "customers.update")
  const canAdjustWallet = hasPermission(admin, "customers.wallet")

  const customer = await getAdminCustomerDetail(customerId)

  if (!customer) {
    notFound()
  }

  const stats = [
    {
      label: "سفارش‌ها",
      value: formatNumber(customer.orderCount),
      unit: "سفارش",
      icon: ShoppingBag,
    },
    {
      label: "مجموع خرید",
      value: formatPrice(customer.totalSpent),
      unit: "تومان",
      icon: Wallet,
    },
    {
      label: "سفارش پرداخت‌شده",
      value: formatNumber(customer.paidOrders),
      unit: "سفارش",
      icon: ShoppingBag,
    },
    {
      label: "سفارش لغو‌شده",
      value: formatNumber(customer.canceledOrders),
      unit: "سفارش",
      icon: ShoppingBag,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.name}
        description={`${customer.email} — عضویت از ${formatJalali(
          customer.createdAt
        )}`}
        actions={
          <div className="flex items-center gap-2">
            <CustomerStatusButton
              id={customer.id}
              name={customer.name}
              isActive={customer.isActive}
            />

            <Link
              href="/admin/customers"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              بازگشت
              <ArrowRight size={15} />
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-center gap-2 text-muted-foreground">
                <Icon size={16} />
                <span className="text-xs">{stat.label}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-bold text-foreground">
                  {stat.value}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {stat.unit}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border p-5">
              <h2 className="font-bold text-foreground">سفارش‌ها</h2>

              <span className="text-xs text-muted-foreground">
                {formatNumber(customer.orders.length)} مورد اخیر
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-right">
                <thead>
                  <tr className="bg-muted/70 text-xs text-muted-foreground">
                    <th className="px-5 py-4 font-semibold">شماره</th>
                    <th className="px-5 py-4 font-semibold">اقلام</th>
                    <th className="px-5 py-4 font-semibold">مبلغ</th>
                    <th className="px-5 py-4 font-semibold">وضعیت</th>
                    <th className="px-5 py-4 font-semibold">تاریخ</th>
                  </tr>
                </thead>

                <tbody>
                  {customer.orders.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-xs text-muted-foreground"
                      >
                        این مشتری هنوز سفارشی ثبت نکرده است.
                      </td>
                    </tr>
                  )}

                  {customer.orders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status]

                    return (
                      <tr
                        key={order.id}
                        className="border-t border-border text-xs"
                      >
                        <td className="px-5 py-4 font-semibold text-primary">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="hover:text-primary-hover"
                          >
                            #ORD-{order.id}
                          </Link>
                        </td>

                        <td className="px-5 py-4 text-muted-foreground">
                          {formatNumber(order.itemCount)} عدد
                        </td>

                        <td className="px-5 py-4 font-bold text-foreground">
                          {formatPrice(order.total)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-lg px-2.5 py-1.5 font-semibold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-muted-foreground">
                          {formatJalali(order.createdAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">حساب کاربری</h2>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">شناسه</dt>
                <dd className="font-semibold text-foreground">
                  {formatNumber(customer.id)}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">وضعیت</dt>
                <dd
                  className={`rounded-lg px-2 py-1 font-semibold ${
                    customer.isActive
                      ? "bg-success-soft text-success-strong"
                      : "bg-danger-soft text-danger-strong"
                  }`}
                >
                  {customer.isActive ? "فعال" : "غیرفعال"}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">آخرین سفارش</dt>
                <dd className="font-semibold text-foreground">
                  {formatJalali(customer.lastOrderAt)}
                </dd>
              </div>
            </dl>

            {canEdit ? (
              <CustomerProfileForm
                customer={{
                  id: customer.id,
                  name: customer.name,
                  email: customer.email,
                  phone: customer.phone,
                }}
              />
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Wallet size={17} className="text-primary" />
              <h2 className="font-bold text-foreground">کیف پول</h2>
            </div>

            <CustomerWalletPanel
              userId={customer.id}
              wallet={customer.wallet}
              canAdjust={canAdjustWallet}
              transactions={customer.walletTransactions}
            />
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <MapPin size={17} className="text-primary" />
              <h2 className="font-bold text-foreground">
                آدرس‌ها ({formatNumber(customer.addressCount)})
              </h2>
            </div>

            {canEdit ? (
              <CustomerAddressManager
                userId={customer.id}
                addresses={customer.addresses}
              />
            ) : (
              <div className="mt-4 space-y-3">
                {customer.addresses.map((address) => (
                  <div
                    key={address.id}
                    className="rounded-xl border border-border bg-muted/40 p-3 text-[11px]"
                  >
                    {address.city} — {address.street}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">یادداشت‌های داخلی</h2>

            {canEdit ? (
              <CustomerNotesPanel
                userId={customer.id}
                notes={customer.notes}
              />
            ) : (
              <ul className="mt-4 space-y-2">
                {customer.notes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-xl border border-border bg-muted/40 p-3 text-xs"
                  >
                    {note.note}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
