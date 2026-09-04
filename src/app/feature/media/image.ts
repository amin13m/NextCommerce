import sharp from "sharp"
import { ProcessedImage } from "./types";
import { IMAGE_WIDTH, QUALITY } from "./constants";


export async function processImage(file: File) : Promise<ProcessedImage> {
    const buffer = Buffer.from(await file.arrayBuffer());

    const image = sharp(buffer)

    const metadata = await image.metadata()
    const outputBuffer  = await image
        .resize({width:IMAGE_WIDTH})
        .webp({quality:QUALITY})
        .toBuffer()

    return {
        buffer :outputBuffer,

        width: metadata.width ?? 0,
        height: metadata.height ?? 0,

        size: outputBuffer.length,
        mimeType: "image/webp",
    };
    
}