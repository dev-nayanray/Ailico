/**
 * Static search. The index is built at build time (src/pages/search-index.json.ts)
 * and filtered in the browser. Pure functions only, no DOM access.
 */
import { tagLabel } from './text.ts';

export interface SearchDocument {
	type: 'article' | 'tool';
	slug: string;
	title: string;
	description: string;
	category: string;
	tags: string[];
	url: string;
	/** Extra terms worth matching, such as the vendor or alternative product names. */
	keywords?: string[];
	publishedAt?: string;
}

export interface SearchResult extends SearchDocument {
	score: number;
}

/** The slice of an article entry that the search index needs. */
export interface ArticleSource {
	id: string;
	data: {
		title: string;
		description: string;
		tags: readonly string[];
		publishedAt: Date;
	};
}

/** The slice of a tool entry that the search index needs. */
export interface ToolSource {
	id: string;
	data: {
		name: string;
		tagline: string;
		description: string;
		vendor?: string | undefined;
		features: readonly string[];
		useCases: readonly string[];
		alternatives: readonly unknown[];
	};
}

export function buildArticleDocument(post: ArticleSource, categoryName: string): SearchDocument {
	return {
		type: 'article',
		slug: post.id,
		title: post.data.title,
		description: post.data.description,
		category: categoryName,
		tags: [...post.data.tags],
		url: `/blog/${post.id}/`,
		keywords: post.data.tags.map(tagLabel),
		publishedAt: post.data.publishedAt.toISOString(),
	};
}

/** Names of alternatives come from the caller as plain strings (ids resolved to names). */
export function buildToolDocument(
	tool: ToolSource,
	categoryName: string,
	alternativeNames: readonly string[] = [],
): SearchDocument {
	return {
		type: 'tool',
		slug: tool.id,
		title: tool.data.name,
		description: tool.data.tagline,
		category: categoryName,
		tags: [...tool.data.useCases],
		url: `/tools/${tool.id}/`,
		keywords: [tool.data.vendor ?? '', ...tool.data.features, ...alternativeNames, tool.data.description].filter(
			(value): value is string => value.length > 0,
		),
	};
}

function normalize(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
}

export function tokenize(query: string): string[] {
	return normalize(query)
		.split(/[^\p{L}\p{N}]+/u)
		.filter((token) => token.length > 0)
		.slice(0, 8);
}

interface IndexedDocument {
	doc: SearchDocument;
	title: string;
	description: string;
	category: string;
	tags: string;
	keywords: string;
}

function indexDocument(doc: SearchDocument): IndexedDocument {
	return {
		doc,
		title: normalize(doc.title),
		description: normalize(doc.description),
		category: normalize(doc.category),
		tags: normalize(`${doc.tags.join(' ')} ${doc.tags.map(tagLabel).join(' ')}`),
		keywords: normalize((doc.keywords ?? []).join(' ')),
	};
}

function scoreToken(entry: IndexedDocument, token: string): number {
	let score = 0;
	const wordStart = new RegExp(`(^|[^\\p{L}\\p{N}])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u');
	if (wordStart.test(entry.title)) {
		score += 8;
	} else if (entry.title.includes(token)) {
		score += 5;
	}
	if (entry.tags.split(' ').includes(token)) {
		score += 6;
	} else if (entry.tags.includes(token)) {
		score += 3;
	}
	if (entry.category.includes(token)) {
		score += 3;
	}
	if (entry.keywords.includes(token)) {
		score += 4;
	}
	if (entry.description.includes(token)) {
		score += 2;
	}
	return score;
}

/**
 * Every query token must match somewhere (AND). Results are ranked by where the
 * matches occur: title and tags weigh more than the description.
 */
export function searchDocuments(
	docs: readonly SearchDocument[],
	query: string,
	limit = 30,
): SearchResult[] {
	const tokens = tokenize(query);
	if (tokens.length === 0) {
		return [];
	}
	const normalizedQuery = normalize(query.trim());
	const results: SearchResult[] = [];

	for (const doc of docs) {
		const entry = indexDocument(doc);
		let score = 0;
		let matchedAll = true;
		for (const token of tokens) {
			const tokenScore = scoreToken(entry, token);
			if (tokenScore === 0) {
				matchedAll = false;
				break;
			}
			score += tokenScore;
		}
		if (!matchedAll) {
			continue;
		}
		if (tokens.length > 1 && entry.title.includes(normalizedQuery)) {
			score += 6;
		}
		results.push({ ...doc, score });
	}

	return results
		.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
		.slice(0, limit);
}

/** Suggested links shown before a query is typed. Only terms with real matches are offered. */
export function popularSearchTerms(
	docs: readonly SearchDocument[],
	terms: readonly string[],
	max = 8,
): string[] {
	return terms.filter((term) => searchDocuments(docs, term, 1).length > 0).slice(0, max);
}
