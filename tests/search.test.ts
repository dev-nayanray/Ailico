import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchDocuments, tokenize, type SearchDocument } from '../src/utils/search.ts';

const docs: SearchDocument[] = [
	{ type: 'article', slug: 'a', title: 'Best AI Writing Tools for Bloggers', description: 'Drafting and editing', category: 'AI Tools', tags: ['ai-writing', 'blogging'], url: '/blog/a/' },
	{ type: 'article', slug: 'b', title: 'Free Website Hosting', description: 'Static hosts for beginners', category: 'Hosting', tags: ['web-hosting'], url: '/blog/b/' },
	{ type: 'tool', slug: 'c', title: 'Grammarly', description: 'Proofreading assistant', category: 'AI Writing', tags: ['Editing'], url: '/tools/c/', keywords: ['writing'] },
];

test('tokenize normalises case and accents and caps token count', () => {
	assert.deepEqual(tokenize('  Café WRITING  '), ['cafe', 'writing']);
	assert.equal(tokenize('a b c d e f g h i j').length, 8);
	assert.deepEqual(tokenize('   '), []);
});

test('empty queries return no results', () => {
	assert.deepEqual(searchDocuments(docs, ''), []);
});

test('all tokens must match (AND semantics)', () => {
	const results = searchDocuments(docs, 'writing hosting');
	assert.equal(results.length, 0);
});

test('matches title, tags, category and keywords; title matches rank first', () => {
	const results = searchDocuments(docs, 'writing');
	assert.deepEqual(results.map((r) => r.slug), ['a', 'c']);
	assert.equal(searchDocuments(docs, 'hosting')[0]?.slug, 'b');
});

test('no-results query returns an empty array', () => {
	assert.deepEqual(searchDocuments(docs, 'kubernetes'), []);
});
