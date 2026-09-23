
import Link from "next/link"
import {
  ArrowLeft,
  ChevronLeft,
  FolderOpen,
} from "lucide-react"

import { Button, Card } from "@/components/ui"
import type { CategoryCardData } from "@/app/feature/category/types"

interface CategorySectionProps {
  categories: CategoryCardData[]
}

export default function CategorySection({
  categories,
}: CategorySectionProps) {

  if (categories.length === 0) {
    return null
  }

  return (
    <>


      {/* =========================================
          DESKTOP SIDEBAR
      ========================================== */}

      <aside className="hidden lg:block">

        <Card
          className="
            border-border/70
            bg-background/90
            shadow-sm
            backdrop-blur
          "
        >

          <div className="p-4">

            {/* Header */}

            <div className="mb-4 flex items-center gap-3">

              <div
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-primary/10
                  text-primary
                "
              >
                <FolderOpen className="h-4 w-4" />
              </div>

              <div className="min-w-0">

                <h2 className="text-sm font-bold">
                  دسته‌بندی محصولات
                </h2>

                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  محصولات را سریع‌تر پیدا کنید
                </p>

              </div>

            </div>


            {/* Categories */}

            <nav className="space-y-1">

              {categories.map((category) => (

                <Link
                  key={category.id}
                  href={`/products?category=${encodeURIComponent(category.slug)}`}
                  className="
                    group
                    flex
                    min-h-11
                    items-center
                    justify-between
                    gap-2
                    rounded-xl
                    px-2
                    py-1.5
                    transition-all
                    duration-200
                    hover:bg-muted
                  "
                >

                  {/* Image + name */}

                  <span className="flex min-w-0 items-center gap-2.5">

                    <span
                      className="
                        relative
                        h-9
                        w-9
                        shrink-0
                        overflow-hidden
                        rounded-lg
                        bg-muted
                        ring-1
                        ring-border/50
                      "
                    >

                      {category.image ? (
                        <img
                          src={category.image}
                          alt=""
                          className="
                            h-full
                            w-full
                            object-cover
                            transition-transform
                            duration-300
                            group-hover:scale-110
                          "
                        />
                      ) : (
                        <span
                          className="
                            flex
                            h-full
                            w-full
                            items-center
                            justify-center
                            text-xs
                            font-semibold
                            text-muted-foreground
                          "
                        >
                          {category.name.charAt(0)}
                        </span>
                      )}

                    </span>


                    <span
                      className="
                        min-w-0
                        truncate
                        text-xs
                        font-medium
                        transition-colors
                        group-hover:text-primary
                      "
                    >
                      {category.name}
                    </span>

                  </span>


                  {/* Count + arrow */}

                  <span className="flex shrink-0 items-center gap-1">

                    {typeof category.productCount === "number" && (
                      <span
                        className="
                          rounded-full
                          bg-muted
                          px-1.5
                          py-0.5
                          text-[9px]
                          tabular-nums
                          text-muted-foreground
                        "
                      >
                        {category.productCount}
                      </span>
                    )}

                    <ChevronLeft
                      className="
                        h-3.5
                        w-3.5
                        text-muted-foreground
                        transition-all
                        duration-200
                        group-hover:-translate-x-0.5
                        group-hover:text-primary
                      "
                    />

                  </span>

                </Link>

              ))}

            </nav>


            {/* Footer */}

            <div className="mt-3 border-t border-border pt-3">

              <Link
                href="/products"
                className="
                  group
                  flex
                  items-center
                  justify-between
                  rounded-xl
                  px-2
                  py-2.5
                  text-xs
                  font-medium
                  text-primary
                  transition-colors
                  hover:bg-primary/5
                "
              >

                <span>
                  مشاهده همه محصولات
                </span>

                <ArrowLeft
                  className="
                    h-3.5
                    w-3.5
                    transition-transform
                    duration-200
                    group-hover:-translate-x-1
                  "
                />

              </Link>

            </div>

          </div>

        </Card>

      </aside>
    </>
  )
}

