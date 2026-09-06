
export function formatPrice(value:number){
	return new Intl.NumberFormat("fa-IR").format(value)
}


export function getFinalPrice(
	price:number,
	discount:number
){
	return Math.max(
		0,
		price - (price * discount / 100)
	)
}


