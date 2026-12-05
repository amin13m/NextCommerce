import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BrandAdminForm from "@/app/feature/brand/components/BrandAdminForm"
import {
  getAdminBrandDetail,
  getLogoMediaOptions,
} from "@/app/feature/brand/admin-service"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function EditBrandPage({ params }: PageProps) {
  await requirePermission("brands.update")
  await assertModuleEnabled("brands")

  const { id } = await params
  const detail = await getAdminBrandDetail(Number(id))

  if (!detail) notFound()

  const mediaOptions = await getLogoMediaOptions()

  return (
    <div className="space-y-6">
      <PageHeader
        title={`ویرایش ${detail.brand.name}`}
        description="تغییرات برند روی محصولات متصل و صفحه عمومی آن اعمال می‌شود."
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/brands/${detail.brand.id}`}>
              <ArrowRight size={16} />
              بازگشت به جزئیات
            </Link>
          </Button>
        }
      />

      <BrandAdminForm
        brand={detail.brand}
        mediaOptions={mediaOptions}
      />
    </div>
  )
}
