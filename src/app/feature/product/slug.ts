import slugify from "slugify";
import { db } from "@/db";
import { products } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function generateUniqueSlug(name:string):Promise<string>{
  const baseSlug=
    slugify(name,{
      lower:true,
      strict:true,
      trim:true
    }) || "product";

  let slug=baseSlug;
  let counter=1;

  while(true){
    const existing=await db.query.products.findFirst({
      where:eq(products.slug,slug),
      columns:{id:true}
    });

    if(!existing) return slug;

    slug=`${baseSlug}-${counter}`;
    counter++;
  }
}