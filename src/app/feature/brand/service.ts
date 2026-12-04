import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  brandExistsRepository,
  deleteBrandRepository,
  getBrandsRepository,
  getBrandTotalsRepository,
  renameBrandRepository,
  slugify,
} from "./repository"
import type {
  BrandListResult,
  BrandMutationResult,
} from "./types"

export async function getBrands(search?: string): Promise<BrandListResult> {
  const [rows, totals] = await Promise.all([
    getBrandsRepository(search),
    getBrandTotalsRepository(),
  ])

  return {
    items: rows.map((row) => {
      const name = row.name ?? ""

      return {
        name,
        slug: slugify(name),
        productCount: Number(row.productCount),
        activeCount: Number(row.activeCount),
        totalStock: Number(row.totalStock),
      }
    }),
    totalBrands: Number(totals?.totalBrands ?? 0),
    brandedProducts: Number(totals?.brandedProducts ?? 0),
  }
}

export async function renameBrandService(
  from: string,
  to: string,
  adminId: number
): Promise<BrandMutationResult> {
  const source = from.trim()
  const target = to.trim()

  if (!source || !target) {
    return {
      success: false,
      message: "نام برند نمی‌تواند خالی باشد.",
    }
  }

  if (target.length > 80) {
    return {
      success: false,
      message: "نام برند بیش از حد طولانی است.",
    }
  }

  if (source === target) {
    return {
      success: false,
      message: "نام جدید با نام فعلی یکسان است.",
    }
  }

  const exists = await brandExistsRepository(target, source)

  if (exists) {
    return {
      success: false,
      message: "برندی با این نام از قبل وجود دارد.",
    }
  }

  const affected = await renameBrandRepository(source, target)

  if (affected === 0) {
    return {
      success: false,
      message: "برند موردنظر پیدا نشد.",
    }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BRAND_RENAMED",
      entity: "brand",
      entityId: null,
      description: `برند «${source}» به «${target}» تغییر کرد (${affected} محصول).`,
      metadata: JSON.stringify({
        before: { name: source },
        after: { name: target, affectedProducts: affected },
      }),
    })
    .run()

  return {
    success: true,
    message: "نام برند بروزرسانی شد.",
    affected,
  }
}

export async function deleteBrandService(
  name: string,
  adminId: number
): Promise<BrandMutationResult> {
  const source = name.trim()

  if (!source) {
    return {
      success: false,
      message: "نام برند معتبر نیست.",
    }
  }

  const affected = await deleteBrandRepository(source)

  if (affected === 0) {
    return {
      success: false,
      message: "برند موردنظر پیدا نشد.",
    }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BRAND_DELETED",
      entity: "brand",
      entityId: null,
      description: `برند «${source}» از ${affected} محصول حذف شد.`,
      metadata: JSON.stringify({
        before: { name: source },
        after: { name: null, affectedProducts: affected },
      }),
    })
    .run()

  return {
    success: true,
    message: "برند از محصولات حذف شد.",
    affected,
  }
}
