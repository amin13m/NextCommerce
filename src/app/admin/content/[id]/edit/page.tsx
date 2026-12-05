import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BannerForm from "@/app/feature/banner/components/BannerForm"
import {
  getAdminBanner,
  getBannerMediaOptions,
} from "@/app/feature/banner/service"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function EditBannerPage({ params }: PageProps) {
  await requirePermission("content.manage")
  await assertModuleEnabled("content")

  const { id } = await params
  const banner = await getAdminBanner(Number(id))

  if (!banner) notFound()

  const mediaOptions = await getBannerMediaOptions()

  return (
    <div className="space-y-6">
      <PageHeader
        title={`ویرایش ${banner.title}`}
        description="تغییرات پس از ذخیره در صفحه اصلی قابل مشاهده است."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/content">
              <ArrowRight size={16} />
              بازگشت
            </Link>
          </Button>
        }
      />

      <BannerForm
        banner={{
          ...banner,
          isActive: Boolean(banner.isActive),
        }}
        mediaOptions={mediaOptions}
      />
    </div>
  )
}
