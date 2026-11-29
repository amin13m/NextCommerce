export function generateTagSlug(name: string): string {
	return name
		.trim()
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^\u0600-\u06FF\w-]/g, "")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "") || "tag"
}
