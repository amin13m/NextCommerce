import { db } from "@/db";
import { media, productMedia } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import type { Media, NewMedia } from "./types";

type AttachMediaInput={
  productId:number;
  mediaId:number;
  sortOrder?:number;
  isPrimary?:boolean;
};

export const createMedia=async(input:NewMedia):Promise<Media>=>{
  const [created]=await db
    .insert(media)
    .values(input)
    .returning();

  return created;
};

export const getMediaById=async(id:number):Promise<Media|undefined>=>{
  return db.query.media.findFirst({
    where:eq(media.id,id)
  });
};

export const deleteMedia=async(id:number):Promise<Media>=>{
  const [deleted]=await db
    .delete(media)
    .where(eq(media.id,id))
    .returning();

  return deleted;
};

export const attachMediaToProduct=async(input:AttachMediaInput)=>{
  await db.insert(productMedia).values({
    productId:input.productId,
    mediaId:input.mediaId,
    sortOrder:input.sortOrder??0,
    isPrimary:input.isPrimary??false
  });
};

export const detachMediaFromProduct=async(
  productId:number,
  mediaId:number
)=>{
  await db
    .delete(productMedia)
    .where(
      and(
        eq(productMedia.productId,productId),
        eq(productMedia.mediaId,mediaId)
      )
    );
};

export const setPrimaryProductMedia=async(
  productId:number,
  mediaId:number
)=>{
  await db
    .update(productMedia)
    .set({isPrimary:false})
    .where(eq(productMedia.productId,productId));

  await db
    .update(productMedia)
    .set({isPrimary:true})
    .where(
      and(
        eq(productMedia.productId,productId),
        eq(productMedia.mediaId,mediaId)
      )
    );
};

export const updateProductMediaOrder=async(
  productId:number,
  mediaId:number,
  sortOrder:number
)=>{
  await db
    .update(productMedia)
    .set({sortOrder})
    .where(
      and(
        eq(productMedia.productId,productId),
        eq(productMedia.mediaId,mediaId)
      )
    );
};

export const getProductMedia=async(productId:number)=>{
  return db.query.productMedia.findMany({
    where:eq(productMedia.productId,productId),
    with:{
      media:true
    },
    orderBy:[asc(productMedia.sortOrder),desc(productMedia.mediaId)]
  });
};