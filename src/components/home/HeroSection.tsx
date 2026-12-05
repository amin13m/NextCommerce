import Link from "next/link"
import { ArrowLeft, ShieldCheck, Truck, RotateCcw } from "lucide-react"
import { Button, Badge } from "@/components/ui"
import Container from "@/components/layouts/Container"
import type { StorefrontBanner } from "@/app/feature/banner/types"

export default function HeroSection({
  banner,
}: {
  banner?: StorefrontBanner | null
}) {
  return (
    <section
      className="relative isolate overflow-hidden bg-cover bg-center bg-no-repeat lg:bg-fixed"
      style={{
        backgroundImage: `url('${
          banner?.imageUrl || "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg"
        }')`,
        backgroundAttachment: "fixed",
      }}
    >
      <div className="absolute inset-0 -z-10 bg-background/25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-l from-background/75 via-background/35 to-background/5" />

      <Container>
        <div className="flex items-start py-4 sm:py-5 lg:py-7">
          <div className="w-full max-w-3xl space-y-6 text-right sm:space-y-8">
            <Badge>مجموعه جدید</Badge>

            <div className="space-y-4">
              <h1 className="text-4xl font-bold leading-[1.2] sm:text-5xl lg:text-7xl">
                {banner?.title ? (
                  banner.title
                ) : (
                  <>
                    خرید هوشمند،
                    <span className="block text-primary">تجربه‌ای متفاوت</span>
                  </>
                )}
              </h1>

              <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
                {banner?.subtitle ||
                  "جدیدترین محصولات را با بهترین قیمت، ارسال سریع و ضمانت اصالت کالا تجربه کنید."}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-start">
              <Button
                size="lg"
                className="w-full sm:w-auto"
                asChild
              >
                <Link
                  href={banner?.linkUrl || "/products"}
                  className="flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>مشاهده محصولات</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                </Link>
              </Button>

              <Button
                size="lg"
                variant="outline"
                className="w-full bg-background/60 backdrop-blur sm:w-auto"
                asChild
              >
                <Link
                  href="/categories"
                  className="flex items-center justify-center whitespace-nowrap"
                >
                  دسته‌بندی‌ها
                </Link>
              </Button>
            </div>

            <div className="absolute bottom-8 left-4 hidden w-44 flex-col gap-4 sm:flex lg:bottom-12 lg:left-8 lg:w-52">
              <div className="mt-6 flex w-full flex-col gap-3 sm:absolute sm:bottom-8 sm:left-4 sm:mt-0 sm:w-44 lg:bottom-12 lg:left-8 lg:w-52">
                <div className="grid grid-cols-3 rounded-2xl border border-border/60 bg-background/50 p-3 text-center backdrop-blur sm:block sm:space-y-3 sm:text-right">
                  <div className="sm:flex sm:items-center sm:justify-between">
                    <p className="text-lg font-bold lg:text-xl">+10K</p>
                    <p className="mt-1 text-[10px] text-muted-foreground sm:mt-0 lg:text-xs">محصول</p>
                  </div>

                  <div className="border-x border-border/60 sm:border-x-0 sm:border-t sm:pt-3 sm:flex sm:items-center sm:justify-between">
                    <p className="text-lg font-bold lg:text-xl">+5K</p>
                    <p className="mt-1 text-[10px] text-muted-foreground sm:mt-0 lg:text-xs">مشتری</p>
                  </div>

                  <div className="sm:border-t sm:border-border/60 sm:pt-3 sm:flex sm:items-center sm:justify-between">
                    <p className="text-lg font-bold lg:text-xl">24/7</p>
                    <p className="mt-1 text-[10px] text-muted-foreground sm:mt-0 lg:text-xs">پشتیبانی</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border/60 bg-background/50 p-3 backdrop-blur sm:grid-cols-1">
                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3">
                    <Truck className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-[10px] font-medium sm:text-xs">ارسال سریع</span>
                  </div>

                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-[10px] font-medium sm:text-xs">ضمانت اصالت</span>
                  </div>

                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3">
                    <RotateCcw className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-[10px] font-medium sm:text-xs">بازگشت آسان</span>
                  </div>
                </div>
              </div></div></div>
        </div>
      </Container>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent" />
    </section>
  )
}