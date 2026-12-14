import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blogPostingSchema, breadcrumbSchema, organizationSchema, serializeJsonLd } from '../src/utils/schema.ts';

const site = { name: 'Ailico', url: 'https://ailico.top', description: 'd', language: 'en' };

test('organization schema has no ratings or reviews', () => {
	const json = JSON.stringify(organizationSchema(site));
	assert.ok(!/aggregateRating|"review"/i.test(json));
	assert.match(json, /ailico-mark\.png/);
});

test('breadcrumb positions start at 1', () => {
	const crumbs = breadcrumbSchema([
		{ name: 'Home', url: 'https://ailico.top/' },
		{ name: 'Articles', url: 'https://ailico.top/blog/' },
	]) as { itemListElement: { position: number }[] };
	assert.deepEqual(crumbs.itemListElement.map((i) => i.position), [1, 2]);
});

test('blog posting carries dates and publisher', () => {
	const json = JSON.stringify(
		blogPostingSchema(site, {
			title: 'T',
			description: 'D',
			url: 'https://ailico.top/blog/t/',
			publishedAt: '2026-01-01T00:00:00.000Z',
			author: { type: 'Organization', name: 'Ailico Editorial' },
			imageUrl: 'https://ailico.top/images/og/t.jpg',
			tags: ['x'],
			section: 'S',
		}),
	);
	assert.match(json, /"datePublished":"2026-01-01/);
	assert.match(json, /#organization/);
});

test('serializeJsonLd escapes closing script tags', () => {
	const out = serializeJsonLd({ text: '</script><script>alert(1)</script>' });
	assert.ok(!out.includes('</script>'));
});
