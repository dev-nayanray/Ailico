/**
 * Shared data for archives: attaches each post's category name and link so pages
 * can build card lists in one call.
 */
import { getCategories, type CardItem, type Category, type Post } from './content.ts';

export async function toArchiveItems(posts: readonly Post[]): Promise<CardItem[]> {
	const categories = await getCategories();
	const byId = new Map(categories.map((category) => [category.id, category]));
	return posts.map((post) => {
		const category = byId.get(post.data.category.id) as Category | undefined;
		return {
			post,
			categoryName: category?.data.name ?? '',
			categoryHref: `/category/${post.data.category.id}/`,
		};
	});
}
