import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BannerForm from "@/app/feature/banner/components/BannerForm"
import { getBannerMediaOptions } from "@/app/feature/banner/service"

export const dynamic = "force-dynamic"

export default async function NewBannerPage() {
  await requirePermission("content.manage")
  await assertModuleEnabled("content")

  const mediaOptions = await getBannerMediaOptions()

  return (
    <div className="space-y-6">
      <PageHeader
        title="بنر جدید"
        description="عنوان، تصویر، جایگاه و بازه نمایش بنر را تعیین کنید."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/content">
              <ArrowRight size={16} />
              بازگشت
            </Link>
          </Button>
        }
      />

      <BannerForm mediaOptions={mediaOptions} />
    </div>
  )
}
