"use server"

import { adminLogs } from "@/db/schema"
import { db } from "@/db"
import { requirePermission } from "@/app/feature/auth/auth"
import { uploadProductImage } from "../service"

export type MediaUploadState =
  | {
      success: true
      message: string
      media: { id: number; url: string }
    }
  | { success: false; message: string }

export async function uploadAction(
  _prev: MediaUploadState,
  formData: FormData
): Promise<MediaUploadState> {
  const admin = await requirePermission("media.upload")

  try {
    const productId = Number(formData.get("productId"))

    if (!Number.isInteger(productId) || productId <= 0) {
      return { success: false, message: "شناسه محصول معتبر نیست." }
    }

    const media = await uploadProductImage({
      file: formData.get("image"),
      productId,
      isPrimary: formData.get("isPrimary") === "on",
    })

    db.insert(adminLogs)
      .values({
        adminId: admin.id,
        action: "PRODUCT_MEDIA_UPLOADED",
        entity: "product",
        entityId: productId,
        description: `تصویر جدید برای محصول #${productId} بارگذاری شد.`,
        metadata: JSON.stringify({ mediaId: media.id }),
      })
      .run()

    return {
      success: true,
      message: "تصویر با موفقیت بارگذاری شد.",
      media: { id: media.id, url: media.url },
    }
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "بارگذاری تصویر ناموفق بود.",
    }
  }
}
