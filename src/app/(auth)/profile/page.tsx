import Link from "next/link"
import { notFound } from "next/navigation"

import ChangePasswordForm from "@/app/feature/auth/components/ChangePasswordForm"
import LogoutButton from "@/app/feature/auth/components/LogoutButton"
import UserAvatar from "@/app/feature/auth/components/UserAvatar"
import { requireUser } from "@/app/feature/auth/auth"
import AddressManager from "@/app/feature/profile/components/AddressManager"
import AvatarManager from "@/app/feature/profile/components/AvatarManager"
import ProfileForm from "@/app/feature/profile/components/ProfileForm"
import { getAddresses, getProfile } from "@/app/feature/profile/service"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent, CardHeader } from "@/components/ui"

export const dynamic = "force-dynamic"

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireUser("/profile")
  const params = await searchParams
  const next = Array.isArray(params.next) ? params.next[0] : params.next
  const reason = Array.isArray(params.reason)
    ? params.reason[0]
    : params.reason

  // Only allow internal destinations to avoid an open redirect.
  const returnTo = next && next.startsWith("/") ? next : null

  const [profile, addresses] = await Promise.all([
    getProfile(user.id),
    getAddresses(user.id),
  ])

  if (!profile) {
    notFound()
  }

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        {returnTo && reason === "cod" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning-strong">
            <p className="leading-7">
              برای تکمیل سفارش با پرداخت در محل، نام کامل، شماره موبایل معتبر
              و آدرس تحویل (شهر، نشانی و کد پستی) را کامل کنید.
            </p>

            <Button asChild size="sm" variant="outline">
              <Link href={returnTo}>بازگشت به تسویه حساب</Link>
            </Button>
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={profile.name}
                  avatarUrl={profile.avatarUrl}
                  size="lg"
                />

                <div>
                  <h1 className="text-xl font-bold sm:text-2xl">
                    حساب کاربری
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {profile.email}
                  </p>
                </div>
              </div>

              <LogoutButton />
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <AvatarManager profile={profile} />
            <ProfileForm profile={profile} />
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <AddressManager addresses={addresses} />
          </CardContent>
        </Card>

        <ChangePasswordForm />
      </Container>
    </main>
  )
}
