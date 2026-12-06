import Link from "next/link"
import { ShoppingCart, User } from "lucide-react"

import Container from "./Container"
import MobileMenu from "./navbar/MobileMenu"
import UserDropdown from "./navbar/UserDropdown"
import SearchBox from "./navbar/SearchBox"
import MobileNavbarSearch from "./navbar/MobileNavbarSearch"
import { Button } from "@/components/ui"
import { getCurrentUser } from "@/app/feature/auth/auth"
import { getCartItemCount, getGuestCartItemCount } from "@/app/feature/cart/service"
import { readGuestCartToken } from "@/app/feature/cart/guest"
import ProductsDropdown from "./navbar/BrandsDropdown"
import CustomerNotifications from "./navbar/CustomerNotifications"
import ThemeToggle from "@/components/common/ThemeToggle"
import {
  getCustomerRecentNotifications,
  getCustomerUnreadNotificationCount,
} from "@/app/feature/notifications/customer-service"

export default async function Navbar() {
  const user = await getCurrentUser()
  const cartCount = user
    ? await getCartItemCount(user.id)
    : await getGuestCartItemCount(await readGuestCartToken())

  let unreadNotifications = 0
  let recentNotifications: Awaited<
    ReturnType<typeof getCustomerRecentNotifications>
  > = []

  if (user) {
    const notificationSummary = await Promise.all([
      getCustomerUnreadNotificationCount(user.id),
      getCustomerRecentNotifications(user.id, 5),
    ])

    unreadNotifications = notificationSummary[0]
    recentNotifications = notificationSummary[1]
  }

  const notificationItems = recentNotifications.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    href: item.href,
    priority: item.priority,
    createdAt: item.createdAt?.toISOString() ?? null,
  }))

  return (
    <header className="sticky top-0 z-[70] border-b border-border bg-background/80 backdrop-blur">
      <Container>

        <div className="flex h-16 items-center justify-between lg:h-18">

          {/* Left side */}
          <div className="flex shrink-0 items-center gap-2 lg:gap-6 pl-4 lg:p-0">
            <MobileMenu user={user} cartCount={cartCount} />

            <Link
              href="/"
              className="shrink-0 whitespace-nowrap text-xl font-bold tracking-tight lg:text-2xl"
            >
              Store
            </Link>
            

              <ThemeToggle />

            <nav className="hidden items-center gap-6 p-4 lg:flex">
              <ProductsDropdown />
            </nav>
          </div>

          {/* Desktop search */}
          <div className="hidden flex-1 justify-center px-8 lg:flex">
            <SearchBox />
          </div>

          {/* Mobile + right actions */}
          <div className="min-w-0 lg:hidden">

            <MobileNavbarSearch>


              {user && (
                <CustomerNotifications
                  unreadCount={unreadNotifications}
                  notifications={notificationItems}
                />
              )}
              {/* Cart */}
              <Button
                variant="ghost"
                size="icon"
                aria-label="سبد خرید"
                asChild
              >
                <Link
                  href="/cart"
                  className="relative"
                >
                  <ShoppingCart className="h-5 w-5" />

                  <span className="absolute -left-4 -top-4 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground z-[9999]">
                    {cartCount.toLocaleString("fa-IR")}
                  </span>
                </Link>
              </Button>

              {/* User */}
              {user ? (
                <UserDropdown user={user} />
              ) : (
                <>
                  <div className="hidden items-center gap-2 sm:flex">
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                    >
                      <Link href="/login">
                        ورود
                      </Link>
                    </Button>

                    <Button
                      size="sm"
                      asChild
                    >
                      <Link href="/register">
                        ثبت نام
                      </Link>
                    </Button>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="sm:hidden"
                    asChild
                  >
                    <Link
                      href="/login"
                      aria-label="حساب کاربری"
                    >
                      <User className="h-5 w-5" />
                    </Link>
                  </Button>
                </>
              )}


            </MobileNavbarSearch>

          </div>

          {/* Desktop right actions */}
          <div className="hidden items-center gap-1 sm:gap-2 lg:flex">

            {user && (
              <CustomerNotifications
                unreadCount={unreadNotifications}
                notifications={notificationItems}
              />
            )}

            <Button
              variant="ghost"
              size="icon"
              aria-label="سبد خرید"
              asChild
            >
              <Link
                href="/cart"
                className="relative"
              >
                <ShoppingCart className="h-5 w-5" />

                <span className="absolute -left-4 -top-4 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                  {cartCount.toLocaleString("fa-IR")}
                </span>
              </Link>
            </Button>

            {user ? (
              <UserDropdown user={user} />
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                >
                  <Link href="/login">
                    ورود
                  </Link>
                </Button>

                <Button
                  size="sm"
                  asChild
                >
                  <Link href="/register">
                    ثبت نام
                  </Link>
                </Button>
              </div>
            )}

          </div>

        </div>

      </Container>
    </header>
  )
}