import Link from "next/link"

import {
  ArrowLeft,
  MoreHorizontal,
} from "lucide-react"

const orders = [
  {
    id: "#ORD-1024",
    customer: "علی محمدی",
    date: "۱۴۰۵/۰۸/۲۸",
    amount: "۲,۴۵۰,۰۰۰",
    status: "تحویل شده",
    statusColor: "bg-success-soft text-success-strong",
  },
  {
    id: "#ORD-1023",
    customer: "سارا احمدی",
    date: "۱۴۰۵/۰۸/۲۸",
    amount: "۱,۸۰۰,۰۰۰",
    status: "در حال پردازش",
    statusColor: "bg-primary-soft text-primary-strong",
  },
  {
    id: "#ORD-1022",
    customer: "محمد رضایی",
    date: "۱۴۰۵/۰۸/۲۷",
    amount: "۳,۲۰۰,۰۰۰",
    status: "در انتظار پرداخت",
    statusColor: "bg-warning-soft text-warning-strong",
  },
  {
    id: "#ORD-1021",
    customer: "نگار کریمی",
    date: "۱۴۰۵/۰۸/۲۷",
    amount: "۹۵۰,۰۰۰",
    status: "لغو شده",
    statusColor: "bg-danger-soft text-danger-strong",
  },
  {
    id: "#ORD-1020",
    customer: "رضا حسینی",
    date: "۱۴۰۵/۰۸/۲۶",
    amount: "۴,۵۰۰,۰۰۰",
    status: "تحویل شده",
    statusColor: "bg-success-soft text-success-strong",
  },
]

export default function RecentOrders() {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-border p-5 sm:p-6">
        <div>
          <h2 className="font-bold text-foreground">
            آخرین سفارش‌ها
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            آخرین تراکنش‌های فروشگاه
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="flex shrink-0 items-center gap-2 rounded-lg text-xs font-bold text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          مشاهده همه
          <ArrowLeft size={15} />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-right">
          <thead>
            <tr className="bg-muted/70 text-xs text-muted-foreground">
              <th scope="col" className="px-5 py-4 font-semibold">شماره سفارش</th>
              <th scope="col" className="px-5 py-4 font-semibold">مشتری</th>
              <th scope="col" className="px-5 py-4 font-semibold">تاریخ</th>
              <th scope="col" className="px-5 py-4 font-semibold">مبلغ</th>
              <th scope="col" className="px-5 py-4 font-semibold">وضعیت</th>
              <th scope="col" className="px-5 py-4 font-semibold">عملیات</th>
            </tr>
          </thead>

          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="border-t border-border text-xs transition-colors duration-150 hover:bg-muted/50"
              >
                <td className="px-5 py-5 font-semibold text-primary">
                  {order.id}
                </td>

                <td className="px-5 py-5 font-semibold text-foreground">
                  {order.customer}
                </td>

                <td className="px-5 py-5 text-muted-foreground">
                  {order.date}
                </td>

                <td className="px-5 py-5 font-bold text-foreground">
                  {order.amount}
                  <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                    تومان
                  </span>
                </td>

                <td className="px-5 py-5">
                  <span
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${order.statusColor}`}
                  >
                    {order.status}
                  </span>
                </td>

                <td className="px-5 py-5">
                  <button
                    aria-label="گزینه‌های سفارش"
                    className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
