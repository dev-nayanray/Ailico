/**
 * Static search index, generated at build time from public content only.
 * Drafts and scheduled posts never reach it because it reads through the same
 * helpers as the archives.
 */
import type { APIRoute } from 'astro';
import { getCategories, getPublishedPosts, getPublishedTools } from '../utils/content.ts';
import { buildArticleDocument, buildToolDocument } from '../utils/search.ts';
import { toolCategory } from '../config/taxonomies.ts';

export const GET: APIRoute = async () => {
	const [posts, tools, categories] = await Promise.all([getPublishedPosts(), getPublishedTools(), getCategories()]);

	const categoryNames = new Map(categories.map((category) => [category.id, category.data.name]));
	const toolNames = new Map(tools.map((tool) => [tool.id, tool.data.name]));

	const documents = [
		...posts.map((post) =>
			buildArticleDocument(post, categoryNames.get(post.data.category.id) ?? ''),
		),
		...tools.map((tool) =>
			buildToolDocument(
				tool,
				toolCategory(tool.data.category).name,
				tool.data.alternatives.map((ref) => toolNames.get(ref.id) ?? '').filter(Boolean),
			),
		),
	];

	return new Response(JSON.stringify(documents), {
		headers: { 'Content-Type': 'application/json; charset=utf-8' },
	});
};
