export function normalizeTagName(value: string): string {
	return value.trim().replace(/\s+/g, " ")
}



export function normalizeTagNames(
	values: string[]
): string[] {

	const seen = new Set<string>()
	const result: string[] = []

	for (const value of values) {
		const name = normalizeTagName(value)

		if (!name) {
			continue
		}

		const key = name.toLowerCase()

		if (seen.has(key)) {
			continue
		}

		seen.add(key)
		result.push(name)
	}

	return result
}
