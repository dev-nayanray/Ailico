import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	absoluteUrl,
	ensureTrailingSlash,
	isSafeExternalUrl,
	isValidSlug,
	postPath,
	slugify,
	tagPath,
} from '../src/utils/url.ts';

test('isSafeExternalUrl accepts only absolute https URLs without credentials', () => {
	assert.equal(isSafeExternalUrl('https://example.com/pricing'), true);
	assert.equal(isSafeExternalUrl('http://example.com'), false);
	assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
	assert.equal(isSafeExternalUrl('https://user:pass@example.com'), false);
	assert.equal(isSafeExternalUrl('/relative/path'), false);
	assert.equal(isSafeExternalUrl('not a url'), false);
});

test('slugify produces lowercase kebab-case', () => {
	assert.equal(slugify('AI Writing Tools'), 'ai-writing-tools');
	assert.equal(slugify('  Café & Crème!  '), 'cafe-creme');
	assert.equal(slugify('ChatGPT vs Claude'), 'chatgpt-vs-claude');
});

test('isValidSlug rejects malformed slugs', () => {
	assert.equal(isValidSlug('ai-tools'), true);
	assert.equal(isValidSlug('AI-tools'), false);
	assert.equal(isValidSlug('ai--tools'), false);
	assert.equal(isValidSlug('-ai'), false);
	assert.equal(isValidSlug('a'.repeat(81)), false);
});

test('ensureTrailingSlash leaves files and fragments intact', () => {
	assert.equal(ensureTrailingSlash('/blog'), '/blog/');
	assert.equal(ensureTrailingSlash('/blog/'), '/blog/');
	assert.equal(ensureTrailingSlash('/rss.xml'), '/rss.xml');
	assert.equal(ensureTrailingSlash('/blog#top'), '/blog/#top');
});

test('route helpers build canonical trailing-slash paths', () => {
	assert.equal(postPath('my-post'), '/blog/my-post/');
	assert.match(tagPath('ai-writing'), /^\/tag\/ai-writing\/$/);
	assert.equal(absoluteUrl('/blog/x/', 'https://ailico.top'), 'https://ailico.top/blog/x/');
});
