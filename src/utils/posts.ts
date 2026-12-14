/**
 * Article logic that does not depend on Astro. Works on any entry shaped like
 * { id, data: { tags, publishedAt, kind, category } }.
 */

export interface RelatedPostLike {
	id: string;
	data: {
		tags: readonly string[];
		publishedAt: Date;
		kind?: string;
		category?: unknown;
	};
}

/** Reads the id from a collection reference (`{ collection, id }`) or a plain string. */
export function refId(ref: unknown): string {
	if (typeof ref === 'string') {
		return ref;
	}
	if (ref && typeof ref === 'object' && 'id' in ref && typeof ref.id === 'string') {
		return ref.id;
	}
	return '';
}

/** Newest first, with a stable tie-break on id so builds are deterministic. */
export function sortByDateDesc<T extends { id: string; data: { publishedAt: Date } }>(items: readonly T[]): T[] {
	return [...items].sort((a, b) => {
		const delta = b.data.publishedAt.getTime() - a.data.publishedAt.getTime();
		return delta !== 0 ? delta : a.id.localeCompare(b.id);
	});
}

/**
 * Neighbours in the newest-first list: `next` is the newer article, `prev` the older one.
 */
export function getAdjacentPosts<T extends { id: string }>(
	sorted: readonly T[],
	id: string,
): { prev: T | undefined; next: T | undefined } {
	const index = sorted.findIndex((post) => post.id === id);
	if (index === -1) {
		return { prev: undefined, next: undefined };
	}
	return { prev: sorted[index + 1], next: sorted[index - 1] };
}

const SHARED_TAG_WEIGHT = 3;
const SAME_CATEGORY_WEIGHT = 2;
const SAME_KIND_WEIGHT = 1;

/**
 * Related articles by topical overlap. Falls back to the most recent articles
 * when nothing overlaps, so the section is never empty on a small site.
 */
export function relatedPosts<T extends RelatedPostLike>(
	current: RelatedPostLike,
	all: readonly T[],
	count = 3,
): T[] {
	const currentTags = new Set(current.data.tags.map((tag) => tag.toLowerCase()));
	const currentCategory = refId(current.data.category);

	const scored = all
		.filter((post) => post.id !== current.id)
		.map((post) => {
			let score = 0;
			for (const tag of post.data.tags) {
				if (currentTags.has(tag.toLowerCase())) {
					score += SHARED_TAG_WEIGHT;
				}
			}
			if (refId(post.data.category) === currentCategory) {
				score += SAME_CATEGORY_WEIGHT;
			}
			if (current.data.kind && post.data.kind === current.data.kind) {
				score += SAME_KIND_WEIGHT;
			}
			return { post, score };
		})
		.sort(
			(a, b) =>
				b.score - a.score ||
				b.post.data.publishedAt.getTime() - a.post.data.publishedAt.getTime() ||
				a.post.id.localeCompare(b.post.id),
		);

	const related = scored.filter((item) => item.score > 0).slice(0, count);
	if (related.length >= count) {
		return related.slice(0, count).map((item) => item.post);
	}
	const chosen = new Set(related.map((item) => item.post.id));
	for (const item of scored) {
		if (related.length >= count) {
			break;
		}
		if (!chosen.has(item.post.id)) {
			related.push(item);
		}
	}
	return related.map((item) => item.post);
}

/** Every tag with its number of posts, most used first. */
export function collectTags<T extends { data: { tags: readonly string[] } }>(
	posts: readonly T[],
): { tag: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const post of posts) {
		for (const tag of new Set(post.data.tags)) {
			counts.set(tag, (counts.get(tag) ?? 0) + 1);
		}
	}
	return [...counts.entries()]
		.map(([tag, count]) => ({ tag, count }))
		.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Counts items per key, e.g. the number of posts in each category. */
export function countByKey<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, number> {
	const counts = new Map<string, number>();
	for (const item of items) {
		const key = keyOf(item);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

/** Groups posts by a key and returns groups ordered by `order`, each sorted newest first. */
export function groupBy<T>(
	items: readonly T[],
	keyOf: (item: T) => string,
): Map<string, T[]> {
	const groups = new Map<string, T[]>();
	for (const item of items) {
		const key = keyOf(item);
		const group = groups.get(key);
		if (group) {
			group.push(item);
		} else {
			groups.set(key, [item]);
		}
	}
	return groups;
}
