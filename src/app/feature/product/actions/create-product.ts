"use server";

import { redirect } from "next/navigation";
import { createProductService } from "../service";

export async function createProductAction(formData:FormData){
  const result=await createProductService({
    name:formData.get("name"),
    brand:formData.get("brand"),
    shortDescription:formData.get("shortDescription"),
    description:formData.get("description"),
    image:formData.get("image"),
    price:formData.get("price"),
    discount:formData.get("discount"),
    stock:formData.get("stock"),
    status:formData.get("status"),
    isFeatured:formData.get("isFeatured")==="on",
    seoTitle:formData.get("seoTitle"),
    seoDescription:formData.get("seoDescription")
  });

  if(!result.success){
    return result;
  }

  redirect("/admin/products");
}