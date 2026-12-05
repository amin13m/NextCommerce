import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import CouponForm from "@/app/feature/coupon/components/CouponForm"

export const dynamic = "force-dynamic"

export default async function NewCouponPage() {
  await requirePermission("discounts.manage")
  await assertModuleEnabled("discounts")

  return (
    <div className="space-y-6">
      <PageHeader
        title="کد تخفیف جدید"
        description="درصد، حداقل مبلغ سفارش، سقف استفاده و بازه اعتبار را تعیین کنید."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/discounts">
              <ArrowRight size={16} />
              بازگشت
            </Link>
          </Button>
        }
      />

      <CouponForm />
    </div>
  )
}
