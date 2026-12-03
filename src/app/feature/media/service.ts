import { processImage } from "./image";
import { deleteImageFromStorage, saveImageInStorage } from "./storage";
import { validateImageInput } from "./validation";
import {
  attachMediaToProduct,
  createMedia,
  deleteMedia,
  detachMediaFromProduct,
  getMediaById,
} from "./repository";
import { AttachProductImageInput, Media } from "./types";

export async function uploadMedia(input:unknown){
  const data=validateImageInput(input);

  const processed=await processImage(data.file);
  const stored=await saveImageInStorage(processed);

  try{
    return await createMedia({
      filename:stored.filename,
      originalName:data.file.name,
      mediaType:data.mediaType,
      path:stored.path,
      url:stored.url
    });
  }catch(error){
    await deleteImageFromStorage(stored.path);
    throw error;
  }
}



export async function uploadProductImage(input:AttachProductImageInput){
  const media=await uploadMedia({
    file:input.file,
    mediaType:"product_image"
  });

  try{
    await attachMediaToProduct({
      productId:input.productId,
      mediaId:media.id,
      isPrimary:input.isPrimary??false,
      sortOrder:input.sortOrder??0
    });
  }catch(error){
    await deleteMedia(media.id).catch(()=>undefined);
    await deleteImageFromStorage(media.path);
    throw error;
  }

  return media;
}



export async function deleteUploadedMedia(
  productId:number,
  media:Media
){
  await detachMediaFromProduct(productId,media.id).catch(()=>undefined);
  await deleteMedia(media.id).catch(()=>undefined);
  await deleteImageFromStorage(media.path);
}

/**
 * Removes a media row that is not owned by a product (for example an avatar)
 * together with its file on disk.
 */
export async function deleteStandaloneMedia(mediaId:number){
  const media=await getMediaById(mediaId);

  if(!media) return;

  await deleteMedia(media.id).catch(()=>undefined);
  await deleteImageFromStorage(media.path);
}