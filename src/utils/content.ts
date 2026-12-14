/**
 * Content access helpers. Every page goes through these so that drafts and
 * scheduled posts are excluded consistently from archives, feeds, search and
 * the sitemap.
 */
import {
	getCollection,
	getEntries,
	type CollectionEntry,
	type CollectionKey,
	type ReferenceDataEntry,
} from 'astro:content';
import { REVIEW_KINDS, type ArticleKind } from '../config/taxonomies.ts';
import { refId, sortByDateDesc } from './posts.ts';
import { categoryPath, postPath, tagPath, toolPath } from './url.ts';

export type Post = CollectionEntry<'blog'>;
export type Tool = CollectionEntry<'tools'>;
export type Author = CollectionEntry<'authors'>;
export type Category = CollectionEntry<'categories'>;

/** A post together with what a card needs to label it. */
export interface CardItem {
	post: Post;
	categoryName: string;
	categoryHref: string;
}

/**
 * In production a post is public only when it is not a draft and its publish date
 * has passed. In development everything is visible so drafts can be previewed.
 */
export function isPublished(post: Post, now: number = Date.now()): boolean {
	if (post.data.draft) {
		return false;
	}
	if (import.meta.env.PROD && post.data.publishedAt.getTime() > now) {
		return false;
	}
	return true;
}

/**
 * All public posts, newest first. The result is reused across pages during a
 * production build (it is the same data for every page); development always
 * re-reads so edits show up immediately.
 */
let cachedPosts: Promise<Post[]> | undefined;

export async function getPublishedPosts(): Promise<Post[]> {
	if (import.meta.env.PROD && cachedPosts) {
		return cachedPosts;
	}
	const load = getCollection('blog', (post) => isPublished(post)).then(sortByDateDesc);
	if (import.meta.env.PROD) {
		cachedPosts = load;
	}
	return load;
}

/** Posts of the given kinds, newest first. */
export async function getPostsByKind(...kinds: ArticleKind[]): Promise<Post[]> {
	const posts = await getPublishedPosts();
	return posts.filter((post) => (kinds as readonly ArticleKind[]).includes(post.data.kind));
}

/** The newest featured post, or the newest post when none is flagged. */
export function pickFeatured(posts: readonly Post[]): Post | undefined {
	return posts.find((post) => post.data.featured) ?? posts[0];
}

export function isReviewKind(kind: ArticleKind): boolean {
	return (REVIEW_KINDS as readonly ArticleKind[]).includes(kind);
}

/** All tools, alphabetically. Filters and ordering for display happen in the directory. */
export async function getPublishedTools(): Promise<Tool[]> {
	const tools = await getCollection('tools');
	return tools.sort((a, b) => a.data.name.localeCompare(b.data.name));
}

/** All author profiles, alphabetically. */
export async function getAuthors(): Promise<Author[]> {
	const authors = await getCollection('authors');
	return authors.sort((a, b) => a.data.name.localeCompare(b.data.name));
}

/** Categories ordered by their configured `order`, then name. */
export async function getCategories(): Promise<Category[]> {
	const categories = await getCollection('categories');
	return categories.sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

/** Shape of a `reference()` value as stored on an entry. */
export type AnyReference = ReferenceDataEntry<CollectionKey>;

/** Resolves a collection reference (`{ collection, id }`) to its entry. */
export async function getEntryFor<T>(ref: AnyReference): Promise<T | undefined> {
	const [entry] = await getEntries([ref]);
	return entry as T | undefined;
}

/** Looks up several references at once. Missing entries are skipped. */
export async function getMany<T>(refs: readonly AnyReference[]): Promise<Map<string, T>> {
	const entries = await getEntries([...refs]);
	const map = new Map<string, T>();
	for (const entry of entries) {
		if (entry) {
			map.set(entry.id, entry as T);
		}
	}
	return map;
}

export function postUrl(post: Pick<Post, 'id'>): string {
	return postPath(post.id);
}

export function toolUrl(tool: Pick<Tool, 'id'>): string {
	return toolPath(tool.id);
}

export function categoryUrl(category: Pick<Category, 'id'>): string {
	return categoryPath(category.id);
}

export function categoryOf(post: Post): string {
	return refId(post.data.category);
}

export function authorOf(post: Post): string {
	return refId(post.data.author);
}

export function tagUrls(post: Post): { tag: string; url: string }[] {
	return post.data.tags.map((tag) => ({ tag, url: tagPath(tag) }));
}

/** A listing counts as verified only when marked so and checked within the last 180 days. */
export function isToolVerified(tool: Tool, now: number = Date.now()): boolean {
	const { verifiedStatus, lastVerified } = tool.data;
	if (verifiedStatus !== 'verified' || !lastVerified) {
		return false;
	}
	return now - lastVerified.getTime() < 1000 * 60 * 60 * 24 * 180;
}
