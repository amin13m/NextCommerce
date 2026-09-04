import { ALLOWED_TYPES, MAX_SIZE } from "./constants";
import type { NewMedia } from "./types";

export type ValidatedMediaInput={
  file:File;
  mediaType:NonNullable<NewMedia["mediaType"]>;
};

export function validateImageInput(value:unknown):ValidatedMediaInput{
  if(typeof value!=="object"||value===null){
    throw new Error("invalid input");
  }

  const input=value as Record<string,unknown>;

  if(!(input.file instanceof File)){
    throw new Error("image is required");
  }

  if(input.file.size>MAX_SIZE){
    throw new Error("image is too large");
  }

  if(!ALLOWED_TYPES.includes(input.file.type)){
    throw new Error("invalid image type");
  }

  return{
    file:input.file,
    mediaType:(input.mediaType as ValidatedMediaInput["mediaType"])??"product_image"
  };
}