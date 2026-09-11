"use server"

import { getProducts } from "../service"
import type {
  ProductListResult,
  ProductQuery,
} from "../types"

export async function searchProducts(
  query: ProductQuery = {}
): Promise<ProductListResult> {
  return getProducts(query)
}