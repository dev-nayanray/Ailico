/**
 * Preparing rendered article HTML for the RSS feed. Pure functions only.
 */

const DROP_ELEMENTS = /<(script|style|noscript|iframe|form|ins)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

/**
 * Removes elements that do not belong in a feed, makes site-relative URLs
 * absolute so images and links resolve inside feed readers, and removes lazy
 * loading because readers render articles without scrolling.
 */
export function toFeedHtml(html: string, origin: string): string {
	const base = origin.replace(/\/$/, '');
	return html
		.replace(DROP_ELEMENTS, '')
		.replace(/\sloading=(["'])lazy\1/gi, '')
		.replace(/srcset=(["'])([\s\S]*?)\1/gi, (_match, quote: string, list: string) => {
			const absolute = list.replace(/(^|,\s*)(\/(?!\/))/g, `$1${base}/`);
			return `srcset=${quote}${absolute}${quote}`;
		})
		.replace(/\b(src|href|poster)=(["'])\/(?!\/)/gi, `$1=$2${base}/`);
}

/** Prefix for the feed's self-reference and entry links. */
export function feedSelfUrl(origin: string, path = '/rss.xml'): string {
	return `${origin.replace(/\/$/, '')}${path}`;
}
