import { Footer } from "../components/layouts"
import Container from "../components/layouts/Container"

import HeroSection from "../components/home/HeroSection"
import TrustSection from "../components/home/TrustSection"
import CategorySection from "../components/home/CategorySection"
import FeaturedProducts from "../components/home/FeaturedProducts"
import PromoBanner from "../components/home/PromoBanner"
import CategoryScrollNav from "../components/home/CategoryScrollNav"

import { getFeaturedProducts } from "./feature/product/service"
import { getHomepageCategoriesService } from "./feature/category/service"
import { getActiveBanners } from "./feature/banner/service"
import { cn } from "@/lib/utils"

export default async function Home() {
  const [products, categories, heroBanner, promoBanner] = await Promise.all([
    getFeaturedProducts(),
    getHomepageCategoriesService(),
    getActiveBanners("hero"),
    getActiveBanners("promotional"),
  ])

  return (
    <>
      <main className="w-full min-w-0 max-w-full overflow-x-clip">
        {/* Hero */}
        <HeroSection banner={heroBanner[0] ?? null} />

        {/* Trust */}
        <TrustSection />

        {/* HOME CONTENT */}
        <section className="w-full min-w-0 max-w-full overflow-x-clip py-6 sm:py-8 lg:py-10">
          <Container>
            {/* MOBILE CATEGORY NAV
                فقط خود این بخش اسکرول افقی دارد */}
            <CategoryScrollNav categories={categories} />

            {/* SIDEBAR + MAIN CONTENT */ }
            <div
              className=" 
                grid
                w-full
                min-w-0
                max-w-full
                items-start
                gap-6
                overflow-x-clip
                lg:grid-cols-[250px_minmax(0,1fr)]
                lg:gap-8
                xl:grid-cols-[250px_minmax(0,2fr)]
              "
            >
              {/* DESKTOP CATEGORY SIDEBAR */}
              <div
                className="
                  min-w-0
                  max-w-full
                  lg:sticky
                  lg:top-24
                  lg:self-start
                "
              >
                <CategorySection categories={categories} />
              </div>

              {/* MAIN HOME CONTENT */}
              <div className="min-w-0 max-w-full overflow-x-clip">
                <FeaturedProducts products={products} />

                <PromoBanner banner={promoBanner[0] ?? null} />
              </div>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </>
  )
}