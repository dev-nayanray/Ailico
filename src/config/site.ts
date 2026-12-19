/**
 * Site-wide constants shared by the Astro config, pages, components and build scripts.
 *
 * Keep this module free of `import.meta.env` and other runtime state: it is
 * imported by astro.config.mjs and by plain Node scripts.
 */

/** Canonical origin. No trailing slash. */
export const SITE_URL = 'https://ailico.top';

export const site = {
	name: 'Ailico',
	domain: 'ailico.top',
	url: SITE_URL,
	tagline: 'AI. Software. Smarter Work.',
	/** Home page <title>. 43 characters. */
	title: 'Ailico — AI Tools, Software Reviews & Guides',
	/** Home page meta description. 147 characters. */
	description:
		'Independent AI tool picks, software comparisons and practical guides for freelancers, developers and small teams. Plainly explained, free to read.',
	defaultOgImage: '/images/og/default.jpg',
	language: 'en',
	locale: 'en_US',
} as const;

export interface NavItem {
	readonly label: string;
	readonly href: string;
}

export const primaryNav: readonly NavItem[] = [
	{ label: 'Articles', href: '/blog/' },
	{ label: 'AI Tools', href: '/tools/' },
	{ label: 'Reviews', href: '/reviews/' },
	{ label: 'Categories', href: '/categories/' },
	{ label: 'About', href: '/about/' },
];

export const legalNav: readonly NavItem[] = [
	{ label: 'Privacy Policy', href: '/privacy-policy/' },
	{ label: 'Cookie Policy', href: '/cookie-policy/' },
	{ label: 'Terms of Use', href: '/terms/' },
	{ label: 'Disclaimer', href: '/disclaimer/' },
	{ label: 'Affiliate Disclosure', href: '/affiliate-disclosure/' },
];

/**
 * External profiles. Leave a value empty until the real profile exists; empty
 * entries are not rendered. Do not add handles that have not been created.
 */
export const socialLinks: Readonly<Record<'x' | 'linkedin' | 'youtube' | 'bluesky' | 'instagram', string>> = {
	x: '',
	linkedin: '',
	youtube: '',
	bluesky: '',
	instagram: '',
};

/** How many items each home page section shows. */
export const homepage = {
	featured: 1,
	latest: 6,
	tools: 4,
	comparisons: 3,
	guides: 3,
} as const;

/** Items per page on paginated archives. */
export const pageSize = 12;

/**
 * Owner-specific facts the legal pages need. Leave a value empty until the real
 * one is known; the affected page then shows a clearly marked notice instead of
 * invented details, and `npm run audit` lists what is still missing.
 */
export const legal = {
	/** Legal name of the person or company that owns the site. */
	entityName: 'Ailico',
	/** Address for privacy requests, e.g. "privacy@ailico.top". Must be a working mailbox. */
	contactEmail: 'info@ailico.top',
	/** Date the legal pages were last reviewed, as YYYY-MM-DD. */
	effectiveDate: '2026-12-14',
	/** Date the privacy and cookie pages were last updated, as YYYY-MM-DD. */
	privacyUpdated: '2026-12-20',
	/** Law and courts that govern the Terms of Use, e.g. "England and Wales". */
	governingLaw: 'Bangladesh',
} as const;

/** Key used for the theme preference in localStorage. */
export const THEME_STORAGE_KEY = 'ailico:theme';

const CONTENT_PATHS: readonly RegExp[] = [
	/^\/blog\/[^/]+\/$/,
	/^\/category\/[^/]+\/$/,
	/^\/tag\/[^/]+\/$/,
	/^\/tools\/[^/]+\/$/,
];

const EXCLUDED_PATHS: readonly RegExp[] = [/^\/404\/?$/, /^\/search\/?$/];

/** True for pages whose lastmod is managed in sitemap-content.xml. */
export function belongsToContentSitemap(pathname: string): boolean {
	return CONTENT_PATHS.some((pattern) => pattern.test(pathname));
}

/** True for pages that must never appear in a sitemap. */
export function isSitemapExcluded(pathname: string): boolean {
	return EXCLUDED_PATHS.some((pattern) => pattern.test(pathname));
}
