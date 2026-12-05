"use server";

import { requirePermission } from "@/app/feature/auth/auth";
import { createProductService } from "../service";
import type { CreateProductActionState } from "../types";

function optionalString(
  formData: FormData,
  key: string
): string | undefined {
  const value = formData.get(key);

  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
}

export async function createProductAction(
  _prevState: CreateProductActionState,
  formData: FormData
): Promise<CreateProductActionState> {
  // Authorization must be enforced at the mutation boundary.
  const admin = await requirePermission("products.create");

  try {
    const images = formData
      .getAll("images")
      .filter(
        (value): value is File =>
          value instanceof File && value.size > 0
      );

    const result = await createProductService({
      name: formData.get("name"),
      brand: optionalString(formData, "brand"),
      shortDescription: optionalString(formData, "shortDescription"),
      description: optionalString(formData, "description"),
      price: formData.get("price"),
      discount: formData.get("discount"),
      stock: formData.get("stock"),
      status: formData.get("status"),
      isFeatured: formData.get("isFeatured") === "on",
      seoTitle: optionalString(formData, "seoTitle"),
      seoDescription: optionalString(formData, "seoDescription"),
      categories: formData.getAll("categories"),
      tags: formData.getAll("tags"),
      images,
    }, admin.id);

    if (!result.success) {
      return {
        ...result,
        status: "error",
      };
    }

    return {
      status: "success",
      success: true,
      message: "محصول با موفقیت ایجاد شد.",
    };
  } catch (error) {
    console.error("[createProductAction]", error);

    return {
      status: "error",
      success: false,
      message: "خطایی هنگام ایجاد محصول رخ داد.",
    };
  }
}
