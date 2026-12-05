import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import Container from "@/components/layouts/Container"
import { Button, Badge } from "@/components/ui"
import type { StorefrontBanner } from "@/app/feature/banner/types"

export default function PromoBanner({
  banner,
}: {
  banner?: StorefrontBanner | null
}) {
  return (
    <section className="py-8 sm:py-10 lg:py-12 ">
      <Container>
        <div className="relative min-h-[420px] overflow-hidden rounded-3xl border border-border bg-background xl:min-w-[890px] px-0">
          {/* Background image */}
          <div
            className="
    absolute
    inset-y-0
    left-0
    w-full
    sm:w-[70%]
    lg:w-[62%]
    bg-cover
    bg-center
    bg-no-repeat

  "
            style={{
              backgroundImage: `url('${banner?.imageUrl || "/uploads/rog.webp"}')`,
            }}
          >
            <div
              className="
      absolute
      inset-0
      bg-gradient-to-r
      from-transparent
      via-background/20
      to-background
    "
            />
          </div>


          {/* Soft top/bottom fade */}
          <div className="absolute inset-0 bg-gradient-to-b from-background/5 via-transparent to-background/20" />

          {/* Content */}
          <div className="relative z-10 flex min-h-[420px] items-center ">
            <div className="w-full px-6 py-10 sm:px-8 lg:max-w-[58%] lg:px-12 xl:max-w-[68%]">
              <div className="space-y-5">
                <Badge>
                  پیشنهاد ویژه
                </Badge>

                <h2 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
                  {banner?.title ? (
                    banner.title
                  ) : (
                    <>
                      تا
                      <span className="text-primary"> ۳۰٪ تخفیف</span> روی
                      محصولات منتخب
                    </>
                  )}
                </h2>

                <p className="max-w-lg text-base leading-8 text-muted-foreground">
                  {banner?.subtitle ||
                    "جدیدترین محصولات را با قیمت ویژه تهیه کنید. این پیشنهاد برای مدت محدود فعال است."}
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:min-w-[400px]">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto mx-1"
                    asChild
                  >
                    <Link
                      href={banner?.linkUrl || "/products?discount=true"}
                      className="flex items-center justify-center gap-2 whitespace-nowrap sm:min-w-[450px]"
                    >
                      <span>مشاهده محصولات تخفیف‌دار</span>
                      <ArrowLeft className="h-4 w-4 shrink-0" />
                    </Link>
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full bg-background/80 sm:w-auto "
                    asChild
                  >
                    <Link
                      href="/products"
                      className="flex items-center justify-center whitespace-nowrap"
                    >
                      همه محصولات
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Campaign badge */}
          <div className="absolute left-4 top-4 z-20 rounded-2xl border border-border bg-background/90 px-4 py-3 shadow-lg backdrop-blur sm:left-6 sm:top-6">
            <p className="text-xs text-muted-foreground">
              پایان کمپین
            </p>

            <p className="text-lg font-bold">
              ۷ روز
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}