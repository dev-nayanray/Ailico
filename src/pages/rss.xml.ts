/**
 * RSS feed of published articles. Drafts and scheduled posts are excluded because
 * the feed reads through the same helper as the archives.
 *
 * Items carry the full article HTML when Astro has already rendered it. If that
 * is unavailable the item falls back to its summary, so the feed never breaks.
 */
import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getPublishedPosts } from '../utils/content.ts';
import { feedSelfUrl, toFeedHtml } from '../utils/feed.ts';
import { absoluteUrl, postPath } from '../utils/url.ts';
import { tagLabel } from '../utils/text.ts';
import { SITE_URL, site } from '../config/site.ts';

/** The content store keeps rendered HTML on entries; it is not part of the public type. */
interface WithRendered {
	rendered?: { html?: string | undefined } | undefined;
}

export const GET: APIRoute = async () => {
	const posts = await getPublishedPosts();

	return rss({
		title: site.title,
		description: site.description,
		site: SITE_URL,
		items: posts.map((post) => {
			const html = (post as unknown as WithRendered).rendered?.html;
			return {
				title: post.data.title,
				description: post.data.description,
				pubDate: post.data.publishedAt,
				link: absoluteUrl(postPath(post.id), SITE_URL),
				categories: post.data.tags.map(tagLabel),
				...(html ? { content: toFeedHtml(html, SITE_URL) } : {}),
			};
		}),
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: `<language>${site.language}</language><atom:link href="${feedSelfUrl(SITE_URL)}" rel="self" type="application/rss+xml"/><copyright>Copyright ${new Date().getFullYear()} ${site.name}</copyright>`,
		stylesheet: '/feed.xsl',
	});
};
