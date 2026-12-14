// Rules for automatically generated articles. Pure functions only: no network,
// no file system. Used by generate-daily-article.mjs and covered by unit tests.
//
// The goal is that an article which breaks the site's editorial standards or
// would fail the build is rejected *before* it is written, and the model is
// asked to fix the listed problems.

export const ALLOWED_COMPONENTS = ['Callout', 'ComparisonTable', 'ProsCons', 'ToolLink', 'ProductCard', 'VerifyNote'];
export const GENERATED_KINDS = ['guide', 'roundup', 'comparison'];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** JSON schema for the model's structured output. */
export function articleSchema(categoryIds) {
	const stringArray = { type: 'array', items: { type: 'string' } };
	return {
		type: 'object',
		additionalProperties: false,
		required: ['slug', 'title', 'description', 'category', 'kind', 'tags', 'coverAlt', 'verdict', 'body'],
		properties: {
			slug: { type: 'string', description: 'URL slug: lowercase words joined by single hyphens, max 80 characters.' },
			title: { type: 'string', description: 'Headline, 20-70 characters.' },
			description: { type: 'string', description: 'Meta description, 90-170 characters, one or two plain sentences.' },
			category: { type: 'string', enum: categoryIds },
			kind: { type: 'string', enum: GENERATED_KINDS },
			tags: { ...stringArray, description: '2-6 lowercase hyphenated tag slugs.' },
			coverAlt: { type: 'string', description: 'Alt text for an abstract geometric cover illustration, 20-160 characters.' },
			verdict: {
				anyOf: [
					{ type: 'null' },
					{
						type: 'object',
						additionalProperties: false,
						required: ['summary', 'pros', 'cons'],
						properties: {
							summary: { type: 'string', description: '40-380 characters.' },
							pros: { ...stringArray, description: '2-5 items, each 4-130 characters.' },
							cons: { ...stringArray, description: '2-5 items, each 4-130 characters.' },
						},
					},
				],
			},
			body: { type: 'string', description: 'The article body in MDX, without frontmatter and without import lines.' },
		},
	};
}

/**
 * Splits MDX into component tags and the remaining prose, honouring braces and
 * quotes inside JSX props (e.g. rows={[{ label: 'a > b' }]}).
 * Returns { components: [{ name, raw }], prose } or { error }.
 */
export function scanMdx(body) {
	const withoutCode = body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
	const components = [];
	let prose = '';
	let i = 0;
	while (i < withoutCode.length) {
		const open = withoutCode.slice(i).match(/^<\/?([A-Z][A-Za-z]*)/);
		if (!open) {
			prose += withoutCode[i];
			i += 1;
			continue;
		}
		const start = i;
		let depth = 0;
		let quote = '';
		let j = i + 1;
		for (; j < withoutCode.length; j += 1) {
			const ch = withoutCode[j];
			if (quote) {
				if (ch === '\\') j += 1;
				else if (ch === quote) quote = '';
				continue;
			}
			if (depth > 0 && (ch === '"' || ch === "'" || ch === '`')) quote = ch;
			else if (ch === '{') depth += 1;
			else if (ch === '}') depth -= 1;
			else if (ch === '>' && depth === 0) break;
		}
		if (j >= withoutCode.length) {
			return { error: `Unclosed component tag starting "${withoutCode.slice(start, start + 40)}"` };
		}
		components.push({ name: open[1], raw: withoutCode.slice(start, j + 1), closing: open[0].startsWith('</') });
		prose += ' ';
		i = j + 1;
	}
	return { components, prose };
}

function propValue(raw, name) {
	return raw.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`))?.slice(1).find((v) => v !== undefined);
}

/**
 * Validates a generated article. `ctx` holds what exists on the site:
 * { categories: string[], toolSlugs: string[], postSlugs: string[] }.
 * Returns a list of human-readable problems; empty means valid.
 */
export function validateArticle(article, ctx) {
	const problems = [];
	const need = (ok, message) => {
		if (!ok) problems.push(message);
	};
	const len = (value) => (typeof value === 'string' ? value.trim().length : 0);

	need(typeof article.slug === 'string' && SLUG.test(article.slug) && article.slug.length <= 80, 'slug must be lowercase words joined by single hyphens, max 80 characters');
	need(!ctx.postSlugs.includes(article.slug), `slug "${article.slug}" is already used by another article; choose a different topic or slug`);
	need(len(article.title) >= 20 && len(article.title) <= 80, `title must be 20-80 characters (it has ${len(article.title)})`);
	need(len(article.description) >= 80 && len(article.description) <= 175, `description must be 80-175 characters (it has ${len(article.description)})`);
	need(ctx.categories.includes(article.category), `category must be one of: ${ctx.categories.join(', ')}`);
	need(GENERATED_KINDS.includes(article.kind), `kind must be one of: ${GENERATED_KINDS.join(', ')}`);
	need(Array.isArray(article.tags) && article.tags.length >= 2 && article.tags.length <= 6, 'use 2-6 tags');
	for (const tag of article.tags ?? []) need(SLUG.test(tag) && tag.length <= 40, `tag "${tag}" must be a lowercase hyphenated slug`);
	need(len(article.coverAlt) >= 20 && len(article.coverAlt) <= 170, 'coverAlt must be 20-170 characters');

	if (article.verdict) {
		const { summary, pros, cons } = article.verdict;
		need(len(summary) >= 40 && len(summary) <= 390, 'verdict.summary must be 40-390 characters');
		for (const [label, list] of [['pros', pros], ['cons', cons]]) {
			need(Array.isArray(list) && list.length >= 1 && list.length <= 6, `verdict.${label} needs 1-6 items`);
			for (const item of list ?? []) need(len(item) >= 4 && len(item) <= 135, `each verdict.${label} item must be 4-135 characters`);
		}
	}

	const body = typeof article.body === 'string' ? article.body : '';
	const words = body.split(/\s+/).filter(Boolean).length;
	need(words >= 900, `body is too short (${words} words); write at least 1,100 words`);
	need(words <= 3200, `body is too long (${words} words); keep it under 2,800 words`);
	need(!/^#\s/m.test(body), 'do not use a level-1 "# " heading; the title is the only h1');
	need((body.match(/^##\s+\S/gm) ?? []).length >= 4, 'use at least 4 "## " section headings');
	need(!/^\s*(import|export)\s/m.test(body), 'do not include import or export lines');
	need(!/^---\s*$/m.test(body.split('\n').slice(0, 3).join('\n')), 'do not include frontmatter in the body');

	// Editorial honesty.
	const plain = body.replace(/<VerifyNote[\s\S]*?<\/VerifyNote>/g, ' ');
	need(!/[$£€]\s?\d|\b\d+(?:\.\d+)?\s?(?:USD|GBP|EUR|dollars|pounds|euros)\b/i.test(body), 'do not state prices or monetary amounts; describe pricing models instead');
	need(!/\b(?:we|I)\s+(?:have\s+)?(?:tested|trialled|trialed|benchmarked|reviewed it|tried it)\b|\bin our (?:tests?|testing|experience)\b|\bhands-on (?:test|testing|review)\b/i.test(body), 'do not claim first-hand testing or experience');
	need(!/\b\d+(?:\.\d+)?\s?%/.test(plain), 'do not state percentages or statistics unless wrapped in <VerifyNote>');
	need(!/according to (?:a|an|one|recent)\s+(?:recent\s+)?(?:study|survey|report|research)/i.test(body), 'do not cite unnamed studies, surveys or reports');
	need(!/\b(?:testimonial|customers? (?:say|said|told us))\b/i.test(body), 'do not include testimonials or quotes from customers');

	// MDX syntax and components.
	const scanned = scanMdx(body);
	if (scanned.error) {
		problems.push(scanned.error);
	} else {
		for (const component of scanned.components) {
			if (!ALLOWED_COMPONENTS.includes(component.name)) {
				problems.push(`component <${component.name}> is not allowed; use only ${ALLOWED_COMPONENTS.join(', ')}`);
				continue;
			}
			if (!component.closing && (component.name === 'ToolLink' || component.name === 'ProductCard')) {
				const slug = propValue(component.raw, 'slug');
				need(Boolean(slug && ctx.toolSlugs.includes(slug)), `<${component.name} slug="${slug ?? ''}"> must use one of these tool slugs: ${ctx.toolSlugs.join(', ')}`);
				need(!/\saffiliate\b/.test(component.raw), 'do not use the affiliate prop');
			}
			if (!component.closing && component.name === 'VerifyNote') {
				need(Boolean(propValue(component.raw, 'note')), '<VerifyNote> needs a note="what to check" prop');
			}
		}
		const opens = scanned.components.filter((c) => !c.closing && !c.raw.endsWith('/>'));
		for (const name of new Set(opens.map((c) => c.name))) {
			const openCount = opens.filter((c) => c.name === name).length;
			const closeCount = scanned.components.filter((c) => c.closing && c.name === name).length;
			need(openCount === closeCount, `<${name}> is opened ${openCount} time(s) but closed ${closeCount} time(s)`);
		}
		const proseNoQuotes = scanned.prose.replace(/^\s*>/gm, '');
		need(!/[{}]/.test(proseNoQuotes), 'curly braces { } are not allowed in prose (they break MDX); rephrase');
		need(!/<(?![A-Z/])/.test(proseNoQuotes), 'a "<" character in prose breaks MDX; write "less than" instead');
	}

	// Links.
	for (const match of body.matchAll(/\]\(([^)\s]+)\)/g)) {
		const href = match[1];
		if (href.startsWith('/')) {
			const post = href.match(/^\/blog\/([^/]+)\/$/);
			const tool = href.match(/^\/tools\/([^/]+)\/$/);
			const category = href.match(/^\/category\/([^/]+)\/$/);
			const ok =
				(post && ctx.postSlugs.includes(post[1])) ||
				(tool && ctx.toolSlugs.includes(tool[1])) ||
				(category && ctx.categories.includes(category[1])) ||
				['/blog/', '/tools/', '/reviews/', '/about/'].includes(href);
			need(Boolean(ok), `internal link ${href} does not exist; link only to the pages listed in the context`);
		} else {
			need(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(href), `external link ${href} must be an absolute https URL`);
		}
	}

	return problems;
}

/** Deterministic 32-bit hash of a string. */
function hash(text) {
	let h = 2166136261;
	for (const ch of text) {
		h ^= ch.codePointAt(0);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

/** Abstract cover illustration in the site's palette, varied by slug. */
export function coverSvg(slug) {
	const h = hash(slug);
	const palette = ['#0E2342', '#CDF46D', '#2F5D9E'];
	const pick = (n) => palette[(h >> n) % 3];
	const variant = h % 3;
	let shapes = '';
	if (variant === 0) {
		for (let i = 0; i < 4; i += 1) {
			const height = 200 + ((h >> (i * 3)) % 300);
			shapes += `<rect x="${260 + i * 200}" y="${720 - height}" width="140" height="${height}" rx="28" fill="${pick(i * 2)}"/>`;
		}
		shapes += `<circle cx="1250" cy="300" r="150" fill="${pick(9)}"/><circle cx="1250" cy="300" r="55" fill="#F4F1EA"/>`;
	} else if (variant === 1) {
		for (let row = 0; row < 3; row += 1) {
			for (let col = 0; col < 4; col += 1) {
				const filled = ((h >> (row * 4 + col)) & 1) === 1;
				const x = 330 + col * 240;
				const y = 190 + row * 190;
				shapes += filled
					? `<rect x="${x}" y="${y}" width="190" height="150" rx="30" fill="${pick(row + col)}"/>`
					: `<rect x="${x + 6}" y="${y + 6}" width="178" height="138" rx="26" fill="none" stroke="#0E2342" stroke-width="12"/>`;
			}
		}
	} else {
		shapes += `<rect x="220" y="200" width="620" height="500" rx="48" fill="${pick(1)}"/>`;
		for (let i = 0; i < 4; i += 1) {
			shapes += `<rect x="280" y="${270 + i * 95}" width="${300 + ((h >> i) % 200)}" height="40" rx="20" fill="#F4F1EA"/>`;
		}
		shapes += `<circle cx="1140" cy="450" r="220" fill="${pick(5)}"/><circle cx="1140" cy="450" r="90" fill="#F4F1EA"/>`;
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">\n  <rect width="1600" height="900" fill="#F4F1EA"/>\n  ${shapes}\n</svg>\n`;
}

/** Builds the full .mdx file. Strings are JSON-quoted, which is valid YAML. */
export function buildMdxFile(article, { date, author = 'ailico-editorial' }) {
	const q = (value) => JSON.stringify(value.trim());
	const lines = [
		'---',
		`title: ${q(article.title)}`,
		`description: ${q(article.description)}`,
		`category: ${article.category}`,
		`author: ${author}`,
		`kind: ${article.kind}`,
		`publishedAt: ${date}`,
		`cover: ../../assets/covers/${article.slug}.svg`,
		`coverAlt: ${q(article.coverAlt)}`,
		`tags: [${article.tags.join(', ')}]`,
		'featured: false',
		'draft: false',
		'affiliateDisclosure: false',
	];
	if (article.verdict && article.kind !== 'guide') {
		lines.push('verdict:', `  summary: ${q(article.verdict.summary)}`, '  pros:');
		for (const pro of article.verdict.pros) lines.push(`    - ${q(pro)}`);
		lines.push('  cons:');
		for (const con of article.verdict.cons) lines.push(`    - ${q(con)}`);
	}
	lines.push('editorNotes:', `  - ${q(`Generated automatically by the daily AI workflow on ${date}. Not reviewed by a person.`)}`, '---');

	const used = ALLOWED_COMPONENTS.filter((name) => new RegExp(`<${name}\\b`).test(article.body));
	const imports = [...new Set([...used, 'Callout'])].sort();
	const disclosure = [
		'',
		'<Callout variant="note" title="How this article was written">',
		'This article was written with the help of AI and published automatically. Product features and plans change often, so check details on each vendor’s official website before you decide.',
		'</Callout>',
		'',
	].join('\n');

	return `${lines.join('\n')}\nimport { ${imports.join(', ')} } from '../../components/blog/editorial.ts';\n\n${article.body.trim()}\n${disclosure}`;
}
