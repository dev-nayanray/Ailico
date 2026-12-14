/**
 * Sitemap XML. Pure functions only.
 */

export function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/\t/g, '&#x9;')
		.replace(/\n/g, '&#xA;')
		.replace(/\r/g, '&#xD;');
}

export interface SitemapEntry {
	/** Absolute URL. */
	readonly url: string;
	/** ISO date (YYYY-MM-DD) or full timestamp. Omit when unknown rather than faking it. */
	readonly lastmod?: string | undefined;
}

export function buildSitemapXml(entries: readonly SitemapEntry[]): string {
	const lines = entries
		.map((entry) => {
			const lastmod = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
			return `  <url>\n    <loc>${escapeXml(entry.url)}</loc>${lastmod}\n  </url>`;
		})
		.join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines}\n</urlset>\n`;
}

export function buildSitemapIndexXml(sitemaps: readonly string[]): string {
	const lines = sitemaps.map((url) => `  <sitemap>\n    <loc>${escapeXml(url)}</loc>\n  </sitemap>`).join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines}\n</sitemapindex>\n`;
}
