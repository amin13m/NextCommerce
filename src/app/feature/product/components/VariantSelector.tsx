type Variant={
 id:number
 color:string|null
 size:string|null
 price:number|null
 stock:number|null
}

interface Props{
 variants:Variant[]
}

export default function VariantSelector({variants}:Props){
 return(
  <div className="space-y-3">
    <h3 className="font-semibold">
      انتخاب مدل
    </h3>

    <div className="flex gap-2 flex-wrap">
      {variants.map(variant=>(
        <button
          key={variant.id}
          className="border rounded-lg px-4 py-2 hover:bg-gray-100"
        >
          {variant.color ?? variant.size}
        </button>
      ))}
    </div>
  </div>
 )
}