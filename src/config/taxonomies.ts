/**
 * Taxonomies. Single source of truth for the content schemas, filters and navigation.
 * Pure constants only (imported by the content config and by tests).
 */

export const ARTICLE_KINDS = ['guide', 'roundup', 'comparison', 'review'] as const;
export type ArticleKind = (typeof ARTICLE_KINDS)[number];

/** Kinds that evaluate software and therefore belong in the Reviews archive. */
export const REVIEW_KINDS = ['roundup', 'comparison', 'review'] as const;

export const KIND_LABELS: Readonly<Record<ArticleKind, string>> = {
	guide: 'Guide',
	roundup: 'Best-of list',
	comparison: 'Comparison',
	review: 'Review',
};

export interface ToolCategory {
	readonly slug: string;
	readonly name: string;
	readonly description: string;
}

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
	{
		slug: 'ai-assistants',
		name: 'AI Assistants',
		description: 'General-purpose chat assistants for drafting, research and analysis.',
	},
	{
		slug: 'ai-writing',
		name: 'AI Writing',
		description: 'Tools for drafting, editing and polishing long- and short-form copy.',
	},
	{
		slug: 'ai-image-design',
		name: 'Image & Design',
		description: 'Image generation and design tools for marketing and visual content.',
	},
	{
		slug: 'ai-video-audio',
		name: 'Video & Audio',
		description: 'Transcription, editing, voice and video generation.',
	},
	{
		slug: 'automation',
		name: 'Automation & Productivity',
		description: 'Workflows, note-taking and tools that remove repetitive steps.',
	},
	{
		slug: 'developer-tools',
		name: 'Developer Tools',
		description: 'Coding assistants and AI features built into development workflows.',
	},
];

export const TOOL_CATEGORY_SLUGS = TOOL_CATEGORIES.map((category) => category.slug) as [
	string,
	...string[],
];

export function toolCategory(slug: string): ToolCategory {
	return TOOL_CATEGORIES.find((category) => category.slug === slug) ?? TOOL_CATEGORIES[0];
}

export const PRICING_MODELS = ['free', 'freemium', 'paid', 'free-trial', 'usage-based'] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];

export const PRICING_LABELS: Readonly<Record<PricingModel, string>> = {
	free: 'Free',
	freemium: 'Freemium',
	paid: 'Paid',
	'free-trial': 'Free trial',
	'usage-based': 'Usage-based',
};

/** Platforms a tool can run on. */
export const PLATFORMS = [
	'web',
	'windows',
	'macos',
	'linux',
	'ios',
	'android',
	'browser-extension',
] as const;

export const PLATFORM_LABELS: Readonly<Record<(typeof PLATFORMS)[number], string>> = {
	web: 'Web',
	windows: 'Windows',
	macos: 'macOS',
	linux: 'Linux',
	ios: 'iOS',
	android: 'Android',
	'browser-extension': 'Browser extension',
};
