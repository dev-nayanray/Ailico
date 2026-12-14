// Writes one new article with Claude and adds it to src/content/blog/.
//
//   ANTHROPIC_API_KEY=... node scripts/automation/generate-daily-article.mjs
//   node scripts/automation/generate-daily-article.mjs --dry-run   # print, write nothing
//
// Run daily by .github/workflows/daily-article.yml, which then runs the full
// check/test/build/verify pipeline and deploys only if everything passes.
//
// Safeguards (see article-rules.mjs): structured JSON output, a strict editorial
// and MDX validator with up to MAX_ATTEMPTS fix-up rounds, no prices, no claims of
// testing, no invented statistics, only existing tools and internal links, and a
// visible AI disclosure at the end of every generated article.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { articleSchema, buildMdxFile, coverSvg, validateArticle } from './article-rules.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BLOG = join(ROOT, 'src/content/blog');
const COVERS = join(ROOT, 'src/assets/covers');
const TOPICS = join(ROOT, 'scripts/automation/topics.json');

const MODEL = process.env.ARTICLE_MODEL || 'claude-opus-5-5';
const EFFORT = process.env.ARTICLE_EFFORT || 'high';
const MAX_ATTEMPTS = 3;
// Claude Opus 5.5 list prices per million tokens, for the cost line in the log only.
const PRICE_IN = 4;
const PRICE_OUT = 20;

const dryRun = process.argv.includes('--dry-run');
const today = (process.env.ARTICLE_DATE || new Date().toISOString()).slice(0, 10);

function frontmatter(source) {
	const block = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
	const get = (key) => block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim().replace(/^"(.*)"$/, '$1');
	return { block, get };
}

async function loadContext() {
	const categories = [];
	for (const file of (await readdir(join(ROOT, 'src/content/categories'))).filter((f) => f.endsWith('.json'))) {
		const data = JSON.parse(await readFile(join(ROOT, 'src/content/categories', file), 'utf8'));
		categories.push({ id: file.replace(/\.json$/, ''), name: data.name, description: data.description });
	}
	const tools = [];
	for (const file of (await readdir(join(ROOT, 'src/content/tools'))).filter((f) => f.endsWith('.json'))) {
		const data = JSON.parse(await readFile(join(ROOT, 'src/content/tools', file), 'utf8'));
		tools.push({ slug: file.replace(/\.json$/, ''), name: data.name, category: data.category, tagline: data.tagline, freePlan: data.pricing.freePlan });
	}
	const posts = [];
	for (const file of (await readdir(BLOG)).filter((f) => /\.mdx?$/.test(f))) {
		const source = await readFile(join(BLOG, file), 'utf8');
		const fm = frontmatter(source);
		posts.push({
			slug: fm.get('slug') || file.replace(/\.mdx?$/, ''),
			title: fm.get('title'),
			category: fm.get('category'),
			kind: fm.get('kind') || 'guide',
			tags: fm.get('tags'),
			publishedAt: fm.get('publishedAt'),
			source,
		});
	}
	return { categories, tools, posts };
}

const SYSTEM = `You are a senior editor at Ailico (ailico.top), an independent publication of AI tool guides, software comparisons and practical how-tos for freelancers, developers, students, small businesses and content creators in the US, UK, Canada, Australia and other English-speaking countries.

You write one complete, genuinely useful article that a reader would be glad to have found. Return it in the JSON format you are given.

Editorial standards. These are strict: an article that breaks them is rejected.
- Be factually cautious. Write only what is broadly true and stable. When a detail changes often (free-plan limits, feature availability by plan, policies), describe it in general terms, or wrap the sentence as <VerifyNote note="what a human should check">the claim</VerifyNote>. Use at most 4 VerifyNotes.
- Never state prices, monetary amounts, discount offers or exact usage limits.
- Never claim that you, the author or Ailico tested, tried, used or benchmarked anything. No first-hand anecdotes. Where useful, say an article is based on publicly available information.
- Never invent statistics, percentages, studies, surveys, quotes, testimonials, ratings or expert names. Do not write percentages at all.
- Never mention affiliate links or deals.
- Prefer practical steps, decision criteria, checklists, examples and trade-offs over hype. Avoid filler such as "in today's fast-paced world", and avoid empty superlatives.
- Use British spelling, consistent with the rest of the site (for example "summarise", "optimise").

Format of "body" (MDX):
- 1,200 to 2,000 words. Start with a 2-3 sentence introduction (no heading), then at least 5 "## " sections; use "### " for sub-sections. Never use "# ".
- Finish with a "## Frequently asked questions" section containing 3 "### " questions with short answers.
- Markdown: paragraphs, lists, **bold**, tables in GitHub pipe syntax, and links.
- Plain-text rules, because MDX is strict: never write { or } or a < character in prose. Write "less than" instead of <. Do not use HTML tags.
- Optional components (use them where they genuinely help, written exactly like this):
  <Callout variant="tip" title="Short title">One or two sentences.</Callout>   (variant: note | tip | warning)
  <ProsCons title="Optional title" pros={['First pro', 'Second pro']} cons={['First con', 'Second con']} />
  <ComparisonTable caption="What the table compares" columns={['Criterion', 'Option A', 'Option B']} rows={[{ label: 'Row label', values: ['A value', 'B value'] }]} />
  <ToolLink slug="chatgpt" toListing>ChatGPT</ToolLink>   (inline link to a tool's page on Ailico)
  <ProductCard slug="chatgpt" label="Best for drafting" note="One sentence of context." />   (on a line of its own)
  <VerifyNote note="what to check">claim that needs checking</VerifyNote>
  Inside component props use single-quoted strings and do not use apostrophes inside them.
- ToolLink and ProductCard may only use the tool slugs listed in the context. Never use the "affiliate" prop.
- Internal links: link 2-4 times to relevant existing Ailico articles using only the exact URLs listed in the context (for example [our keyword guide](/blog/how-to-find-low-competition-keywords/)). You may also link to /tools/.
- External links: only stable, official https home or documentation pages of well-known organisations (for example a vendor's own website). Link sparingly.

Other fields:
- "slug": lowercase hyphenated, based on the main keyword, not already used.
- "title": 20-70 characters, specific and descriptive, no clickbait, no year.
- "description": 90-170 characters, plain sentences.
- "tags": 2-6 lowercase hyphenated slugs; reuse existing tags from the context where they fit.
- "verdict": for "roundup" or "comparison", a balanced summary with 2-5 pros and cons; for "guide", null.
- "coverAlt": describe an abstract geometric illustration of navy, lime and blue shapes on a cream background that relates to the topic.`;

function contextMessage(ctx, topic, example) {
	const existingTags = [...new Set(ctx.posts.flatMap((p) => (p.tags ?? '').replace(/[[\]]/g, '').split(',').map((t) => t.trim()).filter(Boolean)))].sort();
	return [
		`Today's date: ${today}.`,
		'',
		topic
			? `Write this article.\nTopic: ${topic.topic}\nCategory: ${topic.category}\nKind: ${topic.kind}`
			: 'Choose a new, useful topic for the audience that does not overlap with the existing articles below, then write it.',
		'',
		'Categories (use the id):',
		...ctx.categories.map((c) => `- ${c.id}: ${c.name}. ${c.description}`),
		'',
		'Tools in the Ailico directory (slug: name, category, tagline):',
		...ctx.tools.map((t) => `- ${t.slug}: ${t.name}, ${t.category}${t.freePlan ? ', has a free plan' : ''}. ${t.tagline}`),
		'',
		'Existing articles (URL: title). Do not duplicate them; link to the relevant ones:',
		...ctx.posts.map((p) => `- /blog/${p.slug}/: ${p.title}`),
		'',
		`Existing tags: ${existingTags.join(', ')}`,
		'',
		'Here is an existing article, as an example of house style and component usage (frontmatter omitted):',
		'<example>',
		example,
		'</example>',
	].join('\n');
}

function pickExample(ctx, kind) {
	const candidates = ctx.posts.filter((p) => p.kind === kind && !/Generated automatically/.test(p.source));
	const chosen = candidates[0] ?? ctx.posts[0];
	return chosen.source.replace(/^---[\s\S]*?---\s*/, '').replace(/^import .*$/m, '').trim();
}

async function main() {
	if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
		throw new Error('ANTHROPIC_API_KEY is not set. Add it as a GitHub Actions secret (or export it locally).');
	}
	const ctx = await loadContext();
	const queueFile = JSON.parse(await readFile(TOPICS, 'utf8'));
	const topic = queueFile.queue[0] ?? null;
	const rulesCtx = {
		categories: ctx.categories.map((c) => c.id),
		toolSlugs: ctx.tools.map((t) => t.slug),
		postSlugs: ctx.posts.map((p) => p.slug),
	};

	const client = new Anthropic();
	const messages = [{ role: 'user', content: contextMessage(ctx, topic, pickExample(ctx, topic?.kind ?? 'guide')) }];
	let article;
	let inputTokens = 0;
	let outputTokens = 0;

	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
		console.log(`[article] Attempt ${attempt}: asking ${MODEL}${topic ? ` for "${topic.topic}"` : ' to choose a topic'}…`);
		const stream = client.beta.messages.stream({
			model: MODEL,
			max_tokens: 64000,
			betas: ['server-side-fallback-2026-07-01'],
			fallbacks: 'default',
			system: SYSTEM,
			output_config: { effort: EFFORT, format: { type: 'json_schema', schema: articleSchema(rulesCtx.categories) } },
			messages,
		});
		const response = await stream.finalMessage();
		inputTokens += response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0);
		outputTokens += response.usage.output_tokens;

		if (response.stop_reason === 'refusal') {
			throw new Error(`The model declined the request (${response.stop_details?.category ?? 'no category'}). Nothing was published.`);
		}
		if (response.stop_reason === 'max_tokens') {
			throw new Error('The response hit max_tokens before finishing. Nothing was published.');
		}
		const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
		let candidate;
		let problems;
		try {
			candidate = JSON.parse(text);
			problems = validateArticle(candidate, rulesCtx);
		} catch (error) {
			problems = [`The response was not valid JSON: ${error.message}`];
		}
		if (problems.length === 0) {
			article = candidate;
			break;
		}
		console.log(`[article] Attempt ${attempt} rejected:\n  - ${problems.join('\n  - ')}`);
		messages.push({ role: 'assistant', content: response.content });
		messages.push({
			role: 'user',
			content: `The article was rejected by the publishing checks. Fix every problem below and return the complete corrected article in the same JSON format:\n- ${problems.join('\n- ')}`,
		});
	}

	const cost = (inputTokens * PRICE_IN + outputTokens * PRICE_OUT) / 1e6;
	console.log(`[article] Tokens: ${inputTokens} in, ${outputTokens} out (about $${cost.toFixed(2)} at ${MODEL} list prices).`);
	if (!article) {
		throw new Error(`No valid article after ${MAX_ATTEMPTS} attempts. Nothing was published.`);
	}

	const file = buildMdxFile(article, { date: today });
	if (dryRun) {
		console.log(file);
		return;
	}
	await writeFile(join(COVERS, `${article.slug}.svg`), coverSvg(article.slug));
	await writeFile(join(BLOG, `${article.slug}.mdx`), file);
	if (topic) {
		queueFile.queue.shift();
		await writeFile(TOPICS, `${JSON.stringify(queueFile, null, '\t')}\n`);
	}
	console.log(`[article] Wrote src/content/blog/${article.slug}.mdx: "${article.title}"`);
	if (process.env.GITHUB_OUTPUT) {
		appendFileSync(process.env.GITHUB_OUTPUT, `slug=${article.slug}\ntitle=${article.title.replace(/\n/g, ' ')}\n`);
	}
}

main().catch((error) => {
	console.error(`[article] ${error instanceof Anthropic.APIError ? `API error ${error.status}: ` : ''}${error.message}`);
	process.exit(1);
});
