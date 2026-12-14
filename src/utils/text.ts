/**
 * Text helpers. Pure functions only.
 */

const WORDS_PER_MINUTE = 225;

/** Removes Markdown/MDX syntax that is not read as prose: code, URLs, tags, markers. */
export function stripMarkdown(markdown: string): string {
	return markdown
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/import\s+[^;]+?from\s+['"][^'"]+['"];?/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[#>*_~|-]+/g, ' ');
}

/** Approximate reading time in whole minutes, minimum 1. */
export function readingTimeMinutes(markdown: string): number {
	const words = stripMarkdown(markdown)
		.split(/\s+/)
		.filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
	return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export function wordCount(markdown: string): number {
	return stripMarkdown(markdown)
		.split(/\s+/)
		.filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** Truncates on a word boundary and appends an ellipsis when something was cut. */
export function truncate(text: string, maxLength: number): string {
	if (text.length <= maxLength) {
		return text;
	}
	const cut = text.slice(0, maxLength - 1);
	const lastSpace = cut.lastIndexOf(' ');
	return `${cut.slice(0, lastSpace > maxLength * 0.6 ? lastSpace : maxLength - 1).trimEnd()}…`;
}

/** Brand names and acronyms that title-casing would get wrong. */
const KNOWN_LABELS: Readonly<Record<string, string>> = {
	ai: 'AI',
	seo: 'SEO',
	cms: 'CMS',
	api: 'API',
	ui: 'UI',
	ux: 'UX',
	saas: 'SaaS',
	nocode: 'No-Code',
	chatgpt: 'ChatGPT',
	wordpress: 'WordPress',
	webflow: 'Webflow',
	wix: 'Wix',
	claude: 'Claude',
	gemini: 'Gemini',
	canva: 'Canva',
	youtube: 'YouTube',
	github: 'GitHub',
	freelancing: 'Freelancing',
};

/** Human label for a tag slug: "ai-writing" -> "AI Writing". */
export function tagLabel(tag: string): string {
	const slug = tag.trim().toLowerCase();
	if (KNOWN_LABELS[slug]) {
		return KNOWN_LABELS[slug];
	}
	return slug
		.split('-')
		.map((part) => KNOWN_LABELS[part] ?? (part ? part[0].toUpperCase() + part.slice(1) : part))
		.join(' ');
}
