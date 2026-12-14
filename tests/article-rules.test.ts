import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMdxFile, coverSvg, scanMdx, validateArticle } from '../scripts/automation/article-rules.mjs';

const ctx = {
	categories: ['ai-tools', 'seo'],
	toolSlugs: ['chatgpt', 'claude'],
	postSlugs: ['how-to-find-low-competition-keywords'],
};

const paragraph = 'This sentence gives practical, carefully worded guidance for readers who want to work smarter. '.repeat(14);
const body = [
	'An introduction that explains what the reader will learn and why it matters.',
	'',
	'## First section',
	paragraph,
	'<Callout variant="tip" title="A tip">Keep it short.</Callout>',
	'',
	'## Second section',
	`${paragraph} See [our keyword guide](/blog/how-to-find-low-competition-keywords/) and <ToolLink slug="claude" toListing>Claude</ToolLink>.`,
	'',
	'<ComparisonTable caption="Compared" columns={[\'Criterion\', \'A\', \'B\']} rows={[{ label: \'Speed > cost\', values: [\'Fast\', \'Slow\'] }]} />',
	'',
	'## Third section',
	paragraph,
	'<ProductCard slug="chatgpt" label="All-round" note="A note." />',
	'',
	'## Fourth section',
	`${paragraph} <VerifyNote note="check the current free plan">Free plans may change, about 50% of the time.</VerifyNote>`,
	'',
	'## Frequently asked questions',
	'### Is it free?',
	paragraph,
].join('\n');

const good = {
	slug: 'how-to-write-better-prompts',
	title: 'How to Write Better Prompts for AI Assistants',
	description: 'A practical guide to writing clear prompts for AI assistants, with examples, checklists and common mistakes to avoid when you start.',
	category: 'ai-tools',
	kind: 'guide',
	tags: ['ai-tools', 'prompting'],
	coverAlt: 'Abstract navy and lime shapes suggesting a conversation',
	verdict: null,
	body,
};

test('a well-formed article passes', () => {
	assert.deepEqual(validateArticle(good, ctx), []);
});

test('scanMdx keeps braces and ">" inside component props out of the prose', () => {
	const scanned = scanMdx(body);
	assert.equal(scanned.error, undefined);
	assert.ok(!/[{}]/.test(scanned.prose));
	assert.deepEqual([...new Set(scanned.components.map((c: { name: string }) => c.name))].sort(), ['Callout', 'ComparisonTable', 'ProductCard', 'ToolLink', 'VerifyNote']);
});

const broken = (patch: Partial<typeof good>) => validateArticle({ ...good, ...patch }, ctx).join(' | ');

test('editorial violations are rejected', () => {
	assert.match(broken({ body: `${body}\nIt costs $20 a month.` }), /prices/);
	assert.match(broken({ body: `${body}\nWe tested every tool.` }), /first-hand/);
	assert.match(broken({ body: `${body}\nUsage grew 40% last year.` }), /percentages/);
	assert.match(broken({ body: `${body}\nAccording to a recent survey, people like it.` }), /unnamed studies/);
});

test('structural and link problems are rejected', () => {
	assert.match(broken({ slug: 'how-to-find-low-competition-keywords' }), /already used/);
	assert.match(broken({ category: 'cooking' }), /category/);
	assert.match(broken({ body: `# Title\n${body}` }), /level-1/);
	assert.match(broken({ body: `${body}\n<ToolLink slug="nonexistent">X</ToolLink>` }), /tool slugs/);
	assert.match(broken({ body: `${body}\n<Video src="x" />` }), /not allowed/);
	assert.match(broken({ body: `${body}\n[missing](/blog/does-not-exist/)` }), /does not exist/);
	assert.match(broken({ body: `${body}\n[insecure](http://example.com)` }), /https/);
	assert.match(broken({ body: `${body}\nUse {braces} here.` }), /curly braces/);
	assert.match(broken({ body: `${body}\n<Callout>unclosed` }), /opened/);
	assert.match(broken({ body: 'Too short.\n## A\n## B\n## C\n## D' }), /too short/);
});

test('buildMdxFile writes valid frontmatter, imports and the AI disclosure', () => {
	const file = buildMdxFile({ ...good, title: 'Prompts: "quoted" title here' }, { date: '2026-12-15' });
	assert.match(file, /^---\ntitle: "Prompts: \\"quoted\\" title here"\n/);
	assert.match(file, /publishedAt: 2026-12-15/);
	assert.match(file, /draft: false/);
	assert.match(file, /import \{ Callout, ComparisonTable, ProductCard, ToolLink, VerifyNote \} from/);
	assert.match(file, /written with the help of AI/);
	assert.ok(!/verdict:/.test(file), 'guides carry no verdict');
});

test('coverSvg is deterministic and valid-looking SVG', () => {
	assert.equal(coverSvg('a-slug'), coverSvg('a-slug'));
	assert.notEqual(coverSvg('a-slug'), coverSvg('another-slug'));
	assert.match(coverSvg('x'), /^<svg[\s\S]*<\/svg>\n$/);
});
