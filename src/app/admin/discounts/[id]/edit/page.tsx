import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import CouponForm from "@/app/feature/coupon/components/CouponForm"
import { getAdminCouponDetail } from "@/app/feature/coupon/service"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function EditCouponPage({ params }: PageProps) {
  await requirePermission("discounts.manage")
  await assertModuleEnabled("discounts")

  const { id } = await params
  const detail = await getAdminCouponDetail(Number(id))

  if (!detail) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`ویرایش ${detail.coupon.code}`}
        description="تغییرات پس از ذخیره برای سفارش‌های جدید اعمال می‌شود."
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/discounts/${detail.coupon.id}`}>
              <ArrowRight size={16} />
              بازگشت به جزئیات
            </Link>
          </Button>
        }
      />

      <CouponForm coupon={detail.coupon} />
    </div>
  )
}
