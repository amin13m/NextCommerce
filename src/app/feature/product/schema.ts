import { z } from "zod";

const optionalText = z.string().trim().nullish();

export const createProductSchema=z.object({
  name:z.string().trim().min(3).max(200),
  description:optionalText,
  shortDescription:optionalText,
  brand:optionalText,

  price:z.coerce.number().int().min(1),
  discount:z.coerce.number().int().min(0).max(100),
  stock:z.coerce.number().int().min(0),

  status:z.enum(["draft","active","archived"]),
  isFeatured:z.boolean(),

  seoTitle:optionalText,
  seoDescription:optionalText,

  categories:z.array(z.coerce.number().int().positive()).nullish(),

  tags:z.array(z.string().trim().min(1).max(80)).nullish(),

  // فایل تصویر (تک فایل - سازگاری)
  image:z.instanceof(File).nullish(),

  // چند فایل تصویر
  images:z.array(z.instanceof(File)).nullish()
});

export type CreateProductInput=z.infer<typeof createProductSchema>;