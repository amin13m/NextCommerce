import type { ProductCardData } from "../types"


export interface ProductSearchOptions {
	query?: string
}


export interface ScoredProduct {
	product: ProductCardData
	score: number
}


/* ==========================================================================
   NORMALIZE
   ========================================================================== */

export function normalizeSearchText(
	value: string
): string {

	return value
		.trim()
		.toLowerCase()
		.replace(/[يى]/g, "ی")
		.replace(/ك/g, "ک")
		.replace(/ۀ/g, "ه")
		.replace(/ة/g, "ه")
		.replace(/\u200c/g, " ")
		.replace(/\u200f/g, "")
		.replace(/\u200e/g, "")
		.replace(/[ًٌٍَُِّْـ]/g, "")
		.replace(/[^\p{L}\p{N}\s.-]/gu, " ")
		.replace(/\s+/g, " ")
		.trim()
}


/* ==========================================================================
   TOKENIZE
   ========================================================================== */

export function tokenizeSearchQuery(
	query: string
): string[] {

	const normalized =
		normalizeSearchText(query)

	if (!normalized) {
		return []
	}

	return [
		...new Set(
			normalized
				.split(/\s+/)
				.filter(Boolean)
		),
	]
}


/* ==========================================================================
   SEARCH FIELDS
   ========================================================================== */

export function getProductSearchFields(
	product: ProductCardData
): Record<string, string> {

	return {

		name:
			normalizeSearchText(
				product.name
			),

		brand:
			normalizeSearchText(
				product.brand ?? ""
			),

		shortDescription:
			normalizeSearchText(
				product.shortDescription ?? ""
			),

		slug:
			normalizeSearchText(
				product.slug
			),

	}
}


/* ==========================================================================
   SCORE PRODUCT
   ========================================================================== */

export function scoreProduct(
	product: ProductCardData,
	query: string
): number {

	const normalizedQuery =
		normalizeSearchText(query)

	if (!normalizedQuery) {
		return 0
	}

	const fields =
		getProductSearchFields(product)

	const tokens =
		tokenizeSearchQuery(
			normalizedQuery
		)

	if (!tokens.length) {
		return 0
	}

	/*
	|--------------------------------------------------------------------------
	| Exact phrase
	|--------------------------------------------------------------------------
	*/

	if (
		fields.name === normalizedQuery
	) {
		return 10000
	}

	if (
		fields.brand === normalizedQuery
	) {
		return 9000
	}

	/*
	|--------------------------------------------------------------------------
	| Phrase inside field
	|--------------------------------------------------------------------------
	*/

	let score = 0

	if (
		fields.name.includes(
			normalizedQuery
		)
	) {
		score += 5000
	}

	if (
		fields.brand.includes(
			normalizedQuery
		)
	) {
		score += 4000
	}

	if (
		fields.shortDescription.includes(
			normalizedQuery
		)
	) {
		score += 1000
	}

	if (
		fields.slug.includes(
			normalizedQuery
		)
	) {
		score += 500
	}

	/*
	|--------------------------------------------------------------------------
	| Token matching
	|--------------------------------------------------------------------------
	*/

	let matchedTokens = 0

	for (const token of tokens) {

		let tokenScore = 0

		if (
			fields.name === token
		) {
			tokenScore += 1000
		}
		else if (
			fields.name.startsWith(token)
		) {
			tokenScore += 600
		}
		else if (
			fields.name.includes(token)
		) {
			tokenScore += 400
		}

		if (
			fields.brand === token
		) {
			tokenScore += 900
		}
		else if (
			fields.brand.startsWith(token)
		) {
			tokenScore += 500
		}
		else if (
			fields.brand.includes(token)
		) {
			tokenScore += 300
		}

		if (
			fields.shortDescription.includes(
				token
			)
		) {
			tokenScore += 100
		}

		if (
			fields.slug.includes(token)
		) {
			tokenScore += 50
		}

		if (tokenScore > 0) {

			matchedTokens++

			score += tokenScore
		}
	}

	/*
	|--------------------------------------------------------------------------
	| IMPORTANT
	|--------------------------------------------------------------------------
	|
	| If none of the words matched,
	| this product MUST NOT appear.
	|
	*/

	if (matchedTokens === 0) {
		return 0
	}

	/*
	|--------------------------------------------------------------------------
	| Full query coverage bonus
	|--------------------------------------------------------------------------
	*/

	if (
		matchedTokens === tokens.length
	) {
		score += 2000
	}

	return score
}


/* ==========================================================================
   SEARCH
   ========================================================================== */













   
export function searchProducts(
	products: ProductCardData[],
	options: ProductSearchOptions = {}
): ProductCardData[] {

	const query =
		options.query?.trim()

	if (!query) {
		return products
	}

	const scoredProducts: ScoredProduct[] =
		products
			.map(product => ({
				product,

				score:
					scoreProduct(
						product,
						query
					),
			}))
			.filter(
				item =>
					item.score > 0
			)

	return scoredProducts
		.sort((a, b) => {

			if (
				b.score !== a.score
			) {
				return (
					b.score -
					a.score
				)
			}

			return (
				b.product.id -
				a.product.id
			)
		})
		.map(
			item =>
				item.product
		)
}


/* ==========================================================================
   PAGINATED SEARCH
   ========================================================================== */

export function searchProductsPaginated(
	products: ProductCardData[],
	options: ProductSearchOptions & {
		limit?: number
		offset?: number
	} = {}
): {
	items: ProductCardData[]
	total: number
	limit: number
	offset: number
	hasMore: boolean
} {

	const rankedProducts =
		searchProducts(
			products,
			options
		)

	const limit = Math.min(
		Math.max(
			options.limit ?? 20,
			1
		),
		100
	)

	const offset =
		Math.max(
			options.offset ?? 0,
			0
		)

	const total =
		rankedProducts.length

	const items =
		rankedProducts.slice(
			offset,
			offset + limit
		)

	return {

		items,

		total,

		limit,

		offset,

		hasMore:
			offset +
				items.length <
			total,

	}
}