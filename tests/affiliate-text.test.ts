import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAffiliate, outboundRel, resolveOutboundUrl } from '../src/utils/affiliate.ts';
import { readingTimeMinutes, tagLabel, truncate } from '../src/utils/text.ts';
import { chunk, pageNumber, pagePath, stripPaging } from '../src/utils/paginate.ts';

test('affiliate links need a valid https URL and get rel="sponsored"', () => {
	assert.equal(isAffiliate(undefined), false);
	assert.equal(isAffiliate({ url: 'http://insecure.example' }), false);
	assert.equal(isAffiliate({ url: 'https://partner.example/?ref=1' }), true);
	assert.equal(outboundRel({ url: 'https://partner.example/' }), 'sponsored noopener noreferrer');
	assert.equal(outboundRel(undefined), 'noopener noreferrer');
});

test('a malformed affiliate URL falls back to the official website', () => {
	assert.equal(resolveOutboundUrl('https://vendor.example/', { url: 'javascript:alert(1)' }), 'https://vendor.example/');
	assert.equal(resolveOutboundUrl('https://vendor.example/', { url: 'https://p.example/' }), 'https://p.example/');
});

test('text helpers', () => {
	assert.equal(tagLabel('ai-writing'), 'AI Writing');
	assert.equal(tagLabel('wordpress'), 'WordPress');
	assert.equal(readingTimeMinutes('word '.repeat(450)), 2);
	assert.equal(readingTimeMinutes(''), 1);
	assert.equal(truncate('short', 10), 'short');
	assert.ok(truncate('a fairly long sentence that needs cutting', 20).endsWith('…'));
});

test('pagination helpers', () => {
	assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
	assert.equal(pagePath('/blog/', 1), '/blog/');
	assert.equal(pagePath('/blog/', 3), '/blog/page/3/');
	assert.equal(pageNumber('ai-tools/page/2'), 2);
	assert.equal(pageNumber(undefined), 1);
	assert.equal(stripPaging('ai-tools/page/2'), 'ai-tools');
});
