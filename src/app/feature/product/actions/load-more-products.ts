"use server"

import {
	getProducts,
} from "../service"

import type {
	ProductListResult,
	ProductQuery,
} from "../types"


export async function loadMoreProducts(
	query: ProductQuery = {}
): Promise<ProductListResult> {
	return getProducts(query)
}