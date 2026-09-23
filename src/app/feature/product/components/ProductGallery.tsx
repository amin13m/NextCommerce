import Image from "next/image";

type ProductGalleryProps={
  productMedia:{
    sortOrder:number;
    isPrimary:boolean;
    media:{
      url:string;
      filename:string;
    };
  }[];
};


export default function ProductGallery({
  productMedia
}:ProductGalleryProps){

  const images=productMedia
    .sort((a,b)=>a.sortOrder-b.sortOrder);


  if(!images.length)
    return(
      <div className="aspect-square rounded-xl bg-gray-100 flex items-center justify-center">
        بدون تصویر
      </div>
    );


  return(
    <div className="grid grid-cols-2 gap-3">

      {images.map((item,index)=>(

        <div
          key={item.media.filename}
          className={
            index===0
            ?"col-span-2"
            :""
          }
        >

          <Image
            src={item.media.url}
            alt={item.media.filename}
            width={600}
            height={600}
            className="rounded-xl object-cover"
          />

        </div>

      ))}

    </div>
  )
}