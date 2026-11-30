import {
  MoreHorizontal,
  TrendingUp,
} from "lucide-react"

const products = [
  {
    name: "هدفون بی‌سیم مدل Pro",
    category: "لوازم دیجیتال",
    sales: 245,
    price: "۳,۵۰۰,۰۰۰",
    initial: "🎧",
    color: "bg-primary-soft",
  },
  {
    name: "ساعت هوشمند سری ۸",
    category: "گجت هوشمند",
    sales: 186,
    price: "۵,۲۰۰,۰۰۰",
    initial: "⌚",
    color: "bg-success-soft",
  },
  {
    name: "کیبورد مکانیکی",
    category: "لوازم کامپیوتر",
    sales: 142,
    price: "۲,۸۰۰,۰۰۰",
    initial: "⌨️",
    color: "bg-warning-soft",
  },
  {
    name: "اسپیکر بلوتوثی",
    category: "صوتی",
    sales: 98,
    price: "۱,۹۰۰,۰۰۰",
    initial: "🔊",
    color: "bg-danger-soft",
  },
]

export default function TopProducts() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-foreground">
            محصولات پرفروش
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            محصولات برتر این ماه
          </p>
        </div>

        <button
          aria-label="گزینه‌ها"
          className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <MoreHorizontal size={20} />
        </button>
      </div>

      <div className="mt-6 space-y-5">
        {products.map((product) => (
          <div
            key={product.name}
            className="flex items-center gap-3"
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${product.color}`}
            >
              {product.initial}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-foreground">
                {product.name}
              </p>

              <p className="mt-1 text-[10px] text-muted-foreground">
                {product.category}
              </p>

              <div className="mt-2 flex items-center gap-1 text-[10px] text-success-strong">
                <TrendingUp size={12} />

                {product.sales.toLocaleString("fa-IR")} فروش
              </div>
            </div>

            <div className="text-left">
              <p className="whitespace-nowrap text-xs font-bold text-foreground">
                {product.price}
              </p>

              <p className="mt-1 text-[10px] text-muted-foreground">
                تومان
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-primary/10 bg-primary-soft p-4">
        <p className="text-xs font-bold text-primary-strong">
          عملکرد محصولات
        </p>

        <p className="mt-2 text-[11px] leading-6 text-primary-strong/80">
          این محصولات بیشترین سهم را در فروش ماه جاری داشته‌اند.
        </p>
      </div>
    </section>
  )
}
