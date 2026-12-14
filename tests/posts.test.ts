import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectTags, getAdjacentPosts, refId, relatedPosts, sortByDateDesc } from '../src/utils/posts.ts';

const post = (id: string, date: string, tags: string[], category = 'a', kind = 'guide') => ({
	id,
	data: { publishedAt: new Date(date), tags, category: { collection: 'categories', id: category }, kind },
});

const posts = [
	post('old', '2026-01-01', ['seo']),
	post('new', '2026-03-01', ['ai-tools', 'seo'], 'b'),
	post('mid', '2026-02-01', ['ai-tools'], 'b', 'roundup'),
	post('other', '2026-02-15', ['hosting'], 'c', 'comparison'),
];

test('sortByDateDesc orders newest first and is stable on ties', () => {
	assert.deepEqual(sortByDateDesc(posts).map((p) => p.id), ['new', 'other', 'mid', 'old']);
	const tie = [post('b', '2026-01-01', ['x']), post('a', '2026-01-01', ['x'])];
	assert.deepEqual(sortByDateDesc(tie).map((p) => p.id), ['a', 'b']);
});

test('getAdjacentPosts returns older as prev and newer as next', () => {
	const sorted = sortByDateDesc(posts);
	const { prev, next } = getAdjacentPosts(sorted, 'other');
	assert.equal(prev?.id, 'mid');
	assert.equal(next?.id, 'new');
	assert.deepEqual(getAdjacentPosts(sorted, 'missing'), { prev: undefined, next: undefined });
});

test('relatedPosts ranks by overlap, excludes the current post and fills up to count', () => {
	const current = posts[1]!; // new: ai-tools, seo, category b
	const related = relatedPosts(current, posts, 3);
	assert.equal(related.length, 3);
	assert.ok(!related.some((p) => p.id === 'new'));
	assert.equal(related[0]!.id, 'mid'); // shared tag + same category
});

test('refId reads references and plain strings', () => {
	assert.equal(refId({ collection: 'x', id: 'abc' }), 'abc');
	assert.equal(refId('abc'), 'abc');
	assert.equal(refId(undefined), '');
});

test('collectTags counts each tag once per post', () => {
	const tags = collectTags([post('x', '2026-01-01', ['a', 'a', 'b']), post('y', '2026-01-01', ['a'])]);
	assert.deepEqual(tags, [
		{ tag: 'a', count: 2 },
		{ tag: 'b', count: 1 },
	]);
});
