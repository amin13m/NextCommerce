"use server";

import { uploadProductImage } from "../service";

export async function uploadAction(formData:FormData){
  try{
    const media=await uploadProductImage({
      file:formData.get("image"),
      productId:Number(formData.get("productId")),
      isPrimary:true
    });

    /*return{
      success:true,
      media
    };*/
  }catch(error){
    /*
    return{
      success:false,
      message:error instanceof Error ? error.message : "Upload failed"
    };*/
  }
}