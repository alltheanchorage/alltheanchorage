/** Falls back to a plain-text teaser sliced from the article body when no explicit excerpt is set. */
export function makeExcerpt(body: string | undefined, explicit: string | undefined, maxLen = 270): string {
	if (explicit) return explicit;
	if (!body) return '';

	const plain = body
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[#>*_`~]/g, '')
		// Markdown escapes, e.g. "1\)" written to keep "1)" from becoming a list.
		.replace(/\\(.)/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();

	if (plain.length <= maxLen) return plain;
	return `${plain.slice(0, maxLen).replace(/\s+\S*$/, '')}…`;
}
