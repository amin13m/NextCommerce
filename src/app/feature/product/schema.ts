import { z } from "zod";

export const createProductSchema=z.object({
  name:z.string().trim().min(3).max(200),
  description:z.string().optional(),
  shortDescription:z.string().optional(),
  brand:z.string().optional(),

  price:z.coerce.number().min(1),
  discount:z.coerce.number().min(0).max(100),
  stock:z.coerce.number().min(0),

  status:z.enum(["draft","active","archived"]),
  isFeatured:z.coerce.boolean(),

  seoTitle:z.string().optional(),
  seoDescription:z.string().optional(),

  // فایل تصویر
  image:z.instanceof(File).optional()
});

export type CreateProductInput=z.infer<typeof createProductSchema>;