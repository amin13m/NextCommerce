"use server";

import { requireAdmin } from "@/app/feature/auth/auth";
import { uploadProductImage } from "../service";

export async function uploadAction(formData:FormData){
  await requireAdmin();

  try{
    await uploadProductImage({
      file:formData.get("image"),
      productId:Number(formData.get("productId")),
      isPrimary:true
    });

    /*return{
      success:true,
      media
    };*/
  }catch{
    /*
    return{
      success:false,
      message:error instanceof Error ? error.message : "Upload failed"
    };*/
  }
}