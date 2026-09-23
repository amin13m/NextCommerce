interface Props{
 name:string
 brand:string|null
 price:number
 discount:number
 description:string|null
 rating:number
 ratingCount:number
}

export default function ProductInfo({
 name,
 brand,
 price,
 discount,
 description,
 rating,
 ratingCount
}:Props){

 const finalPrice=
 price - Math.floor(price * discount / 100)

 return(
  <div className="space-y-5">

    <div>
      <h1 className="text-2xl font-bold">
        {name}
      </h1>

      {brand&&
        <p className="text-gray-500">
          {brand}
        </p>
      }
    </div>


    <div>
      {discount>0 &&
        <span className="line-through text-gray-400">
          {price}
        </span>
      }

      <p className="text-xl font-bold">
        {finalPrice.toLocaleString()} تومان
      </p>
    </div>


    <div>
      ⭐ {rating}/5
      ({ratingCount} نظر)
    </div>


    <p className="text-gray-700">
      {description}
    </p>


    <button
      className="bg-black text-white rounded-lg px-6 py-3"
    >
      افزودن به سبد
    </button>

  </div>
 )
}