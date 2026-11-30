const statuses = [
  {
    label: "تحویل شده",
    count: 845,
    percent: 66,
    color: "bg-success",
  },
  {
    label: "در حال پردازش",
    count: 245,
    percent: 19,
    color: "bg-primary",
  },
  {
    label: "در انتظار پرداخت",
    count: 124,
    percent: 10,
    color: "bg-warning",
  },
  {
    label: "لغو شده",
    count: 70,
    percent: 5,
    color: "bg-danger",
  },
]

export default function OrderStatus() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="font-bold text-foreground">
        وضعیت سفارش‌ها
      </h2>

      <p className="mt-1 text-xs text-muted-foreground">
        توزیع سفارش‌های ثبت شده
      </p>

      <div className="relative mx-auto mt-8 flex h-48 w-48 items-center justify-center rounded-full">
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "conic-gradient(var(--success) 0% 66%, var(--primary) 66% 85%, var(--warning) 85% 95%, var(--danger) 95% 100%)",
          }}
        />

        <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card">
          <span className="text-3xl font-bold tracking-tight text-foreground">
            ۱,۲۸۴
          </span>

          <span className="mt-1 text-xs text-muted-foreground">
            کل سفارش‌ها
          </span>
        </div>
      </div>

      <div className="mt-8 space-y-5">
        {statuses.map((status) => (
          <div key={status.label}>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {status.label}
              </span>

              <span className="font-semibold text-foreground">
                {status.count.toLocaleString("fa-IR")}
                <span className="mr-2 text-muted-foreground">
                  {status.percent}٪
                </span>
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${status.color}`}
                style={{ width: `${status.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
