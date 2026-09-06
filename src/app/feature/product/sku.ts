import crypto from "node:crypto";

export function generateSKU():string{
  return (`SKU-${crypto.randomUUID()
    .replaceAll("-","")
    .slice(0,10)
    .toUpperCase()}`)
}