/**
 * Content sitemap: article, category, tag and tool pages, each with an accurate
 * lastmod. The @astrojs/sitemap integration handles the remaining pages and
 * indexes this file through `customSitemaps` in astro.config.mjs.
 */
import type { APIRoute } from 'astro';
import { getCategories, getPublishedPosts, getPublishedTools } from '../utils/content.ts';
import { collectTags } from '../utils/posts.ts';
import { buildSitemapXml, type SitemapEntry } from '../utils/sitemap.ts';
import { toIsoDate } from '../utils/dates.ts';
import { absoluteUrl } from '../utils/url.ts';
import { SITE_URL } from '../config/site.ts';

export const GET: APIRoute = async () => {
	const [posts, tools, categories] = await Promise.all([getPublishedPosts(), getPublishedTools(), getCategories()]);

	const entries: SitemapEntry[] = [];

	for (const post of posts) {
		entries.push({
			url: absoluteUrl(`/blog/${post.id}/`, SITE_URL),
			lastmod: toIsoDate(post.data.updatedAt ?? post.data.publishedAt),
		});
	}

	// A category or tag page changes when its newest article does.
	for (const category of categories) {
		const newest = posts.find((post) => post.data.category.id === category.id);
		if (newest) {
			entries.push({
				url: absoluteUrl(`/category/${category.id}/`, SITE_URL),
				lastmod: toIsoDate(newest.data.updatedAt ?? newest.data.publishedAt),
			});
		}
	}

	for (const { tag } of collectTags(posts)) {
		const newest = posts.find((post) => post.data.tags.includes(tag));
		if (newest) {
			entries.push({
				url: absoluteUrl(`/tag/${tag}/`, SITE_URL),
				lastmod: toIsoDate(newest.data.updatedAt ?? newest.data.publishedAt),
			});
		}
	}

	for (const tool of tools) {
		// No date when a listing has never been checked: better absent than made up.
		entries.push({
			url: absoluteUrl(`/tools/${tool.id}/`, SITE_URL),
			lastmod: tool.data.lastVerified ? toIsoDate(tool.data.lastVerified) : undefined,
		});
	}

	return new Response(buildSitemapXml(entries), {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' },
	});
};
