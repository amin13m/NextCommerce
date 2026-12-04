"use server";

import { adminLogs } from "@/db/schema";
import { db } from "@/db";
import { requireAdmin } from "@/app/feature/auth/auth";
import { uploadProductImage } from "../service";

export async function uploadAction(formData: FormData) {
  const admin = await requireAdmin();

  try {
    const productId = Number(formData.get("productId"));

    const media = await uploadProductImage({
      file: formData.get("image"),
      productId,
      isPrimary: true,
    });

    // Keep the admin audit trail complete even for this legacy upload entry
    // point. Only log once the media row was actually attached to a product.
    if (Number.isInteger(productId) && productId > 0) {
      db.insert(adminLogs)
        .values({
          adminId: admin.id,
          action: "PRODUCT_MEDIA_UPLOADED",
          entity: "product",
          entityId: productId,
          description: `تصویر جدید برای محصول #${productId} بارگذاری شد.`,
          metadata: JSON.stringify({ mediaId: media.id }),
        })
        .run();
    }

    /*return{
      success:true,
      media
    };*/
  } catch {
    /*
    return{
      success:false,
      message:error instanceof Error ? error.message : "Upload failed"
    };*/
  }
}
