export function generateCategorySlug(
	name: string
): string {

	return name
		.trim()
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^\u0600-\u06FF\w-]/g, "")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "")
}