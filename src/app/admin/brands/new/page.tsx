import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BrandAdminForm from "@/app/feature/brand/components/BrandAdminForm"
import { getLogoMediaOptions } from "@/app/feature/brand/admin-service"

export const dynamic = "force-dynamic"

export default async function NewBrandPage() {
  await requirePermission("brands.create")
  await assertModuleEnabled("brands")

  const mediaOptions = await getLogoMediaOptions()

  return (
    <div className="space-y-6">
      <PageHeader
        title="برند جدید"
        description="نام، لوگو، توضیحات و اطلاعات SEO برند را ثبت کنید."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/brands">
              <ArrowRight size={16} />
              بازگشت
            </Link>
          </Button>
        }
      />

      <BrandAdminForm mediaOptions={mediaOptions} />
    </div>
  )
}
