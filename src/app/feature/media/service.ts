import { processImage } from "./image";
import { saveImageInStorage } from "./storage";
import { validateImageInput } from "./validation";
import { attachMediaToProduct, createMedia } from "./repository";
import { AttachProductImageInput } from "./types";

export async function uploadMedia(input:unknown){
  const data=validateImageInput(input);

  const processed=await processImage(data.file);
  const stored=await saveImageInStorage(processed);

  return await createMedia({
    filename:stored.filename,
    originalName:data.file.name,
    mediaType:data.mediaType,
    path:stored.path,
    url:stored.url
  });
}



export async function uploadProductImage(input:AttachProductImageInput){
  const media=await uploadMedia({
    file:input.file,
    mediaType:"product_image"
  });

  await attachMediaToProduct({
    productId:input.productId,
    mediaId:media.id,
    isPrimary:input.isPrimary??false,
    sortOrder:input.sortOrder??0
  });

  return media;
}