/**
 * URL helpers. Pure functions only: imported by pages, build scripts and tests.
 */

/** Matches directory-style routes but leaves files (with an extension) alone. */
const FILE_EXT = /\.[a-z0-9]+$/i;

/** True only for absolute https URLs with a host. Anything else is rejected. */
export function isSafeExternalUrl(value: string): boolean {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return false;
	}
	return url.protocol === 'https:' && url.hostname.length > 0 && !url.username && !url.password;
}

/** Resolves an internal path against a base origin and returns the absolute URL. */
export function absoluteUrl(path: string, base: string): string {
	const url = new URL(path, base);
	return url.href;
}

/** Adds a trailing slash to routes and keeps file URLs (e.g. `.xml`, `.jpg`) intact. */
export function ensureTrailingSlash(path: string): string {
	if (path === '' || path.startsWith('#') || FILE_EXT.test(path) || path.endsWith('/')) {
		return path;
	}
	const hashIndex = path.indexOf('#');
	if (hashIndex === -1) {
		return `${path}/`;
	}
	return `${path.slice(0, hashIndex)}/${path.slice(hashIndex)}`;
}

export function stripTrailingSlash(path: string): string {
	if (path.length > 1 && path.endsWith('/')) {
		return path.slice(0, -1);
	}
	return path;
}

/**
 * Lowercase kebab-case slug: "AI Writing Tools" -> "ai-writing-tools".
 * Keeps letters and digits from any script; drops everything else.
 */
export function slugify(input: string): string {
	return input
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function isValidSlug(value: string): boolean {
	return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 80;
}

export function tagSlug(tag: string): string {
	return slugify(tag);
}

export function tagPath(tag: string): string {
	return `/tag/${tagSlug(tag)}/`;
}

export function postPath(slug: string): string {
	return `/blog/${slug}/`;
}

export function toolPath(slug: string): string {
	return `/tools/${slug}/`;
}

export function categoryPath(slug: string): string {
	return `/category/${slug}/`;
}

/** Link to the search page with the query encoded. */
export function searchPath(query: string): string {
	const q = query.trim();
	return q ? `/search/?q=${encodeURIComponent(q)}` : '/search/';
}
