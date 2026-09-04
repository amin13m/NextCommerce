import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { media } from "@/db/schema";

export type Media = InferSelectModel<typeof media>;

export type NewMedia = InferInsertModel<typeof media>;

export type StoredImage = {
  filename: string;
  path: string;
  url: string;
};

export type ProcessedImage = {
  buffer: Buffer;

  width: number;
  height: number;

  size: number;

  mimeType: string;
};




export type AttachProductImageInput={
  file:unknown;
  productId:number;
  isPrimary?:boolean;
  sortOrder?:number;
};