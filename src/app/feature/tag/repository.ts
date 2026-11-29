import { db } from "@/db"
import {
	productTags,
	tags
} from "@/db/schema"

import { normalizeTagNames } from "./normalize"
import { generateTagSlug } from "./slug"

import type { NewTag } from "./types"


type Transaction =
	Parameters<Parameters<typeof db.transaction>[0]>[0]



/* ==========================================================================
   REUSE OR CREATE
   ========================================================================== */

export function resolveOrCreateTagIds(
	tx: Transaction,
	names: string[]
): number[] {

	const normalized = normalizeTagNames(names)

	if (normalized.length === 0) {
		return []
	}

	const existing = tx
		.select({
			id: tags.id,
			name: tags.name,
			slug: tags.slug
		})
		.from(tags)
		.all()

	const byName = new Map(
		existing.map((tag) => [
			tag.name.toLowerCase(),
			tag
		])
	)

	const usedSlugs = new Set(
		existing.map((tag) => tag.slug)
	)

	const tagIds: number[] = []

	for (const name of normalized) {
		const key = name.toLowerCase()
		const existingTag = byName.get(key)

		if (existingTag) {
			tagIds.push(existingTag.id)
			continue
		}

		const baseSlug = generateTagSlug(name)

		let slug = baseSlug
		let counter = 1

		while (usedSlugs.has(slug)) {
			slug = `${baseSlug}-${counter}`
			counter++
		}

		usedSlugs.add(slug)

		const created = tx
			.insert(tags)
			.values({
				name,
				slug
			} satisfies NewTag)
			.returning()
			.get()

		byName.set(key, created)
		tagIds.push(created.id)
	}

	return tagIds
}



/* ==========================================================================
   ASSOCIATE
   ========================================================================== */

export function linkTagsToProduct(
	tx: Transaction,
	productId: number,
	tagIds: number[]
): void {

	if (tagIds.length === 0) {
		return
	}

	tx.insert(productTags)
		.values(
			tagIds.map((tagId) => ({
				productId,
				tagId
			}))
		)
		.onConflictDoNothing()
		.run()
}
