import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { ProcessedImage } from "./types";

export async function saveImageInStorage({buffer}:ProcessedImage){

    const uploadDir = path.join( process.cwd()
        , "public" , "uploads");

// دقیقا مثل pathlib  به جای  Path.cwd() / "public" ...

    const filename = crypto.randomUUID() + ".webp";
    const filePath = path.join( uploadDir , filename );

    await fs.writeFile( filePath , buffer);

// with open(path,"wb") as f:    f.write(data)

    return {
        filename,
        path:filePath,
        url:`/uploads/${filename}`
    };
}