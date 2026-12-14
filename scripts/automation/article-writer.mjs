// Shared article-writing logic, used by both the Cloudflare Worker
// (automation-worker/src/index.mjs) and the local Node script
// (generate-daily-article.mjs). No file system or platform APIs here: callers
// pass in file contents and an Anthropic client.
import { articleSchema, validateArticle } from './article-rules.mjs';

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const DEFAULT_EFFORT = 'high';
export const MAX_ATTEMPTS = 3;
// Claude Opus 5.5 list prices per million tokens, for the cost line in logs only.
const PRICE_IN = 4;
const PRICE_OUT = 20;

export const SYSTEM = `You are a senior editor at Ailico (ailico.top), an independent publication of AI tool guides, software comparisons and practical how-tos for freelancers, developers, students, small businesses and content creators in the US, UK, Canada, Australia and other English-speaking countries.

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

function frontmatterValue(source, key) {
	const block = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
	return block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim().replace(/^"(.*)"$/, '$1');
}

/**
 * Builds the site context from raw file contents.
 * @param {{ categories: {name: string, text: string}[], tools: {name: string, text: string}[], posts: {name: string, text: string}[] }} files
 */
export function buildSiteContext(files) {
	const id = (name) => name.replace(/\.(json|mdx?)$/, '');
	const categories = files.categories.map((f) => {
		const data = JSON.parse(f.text);
		return { id: id(f.name), name: data.name, description: data.description };
	});
	const tools = files.tools.map((f) => {
		const data = JSON.parse(f.text);
		return { slug: id(f.name), name: data.name, category: data.category, tagline: data.tagline, freePlan: data.pricing.freePlan };
	});
	const posts = files.posts.map((f) => ({
		slug: frontmatterValue(f.text, 'slug') || id(f.name),
		title: frontmatterValue(f.text, 'title'),
		kind: frontmatterValue(f.text, 'kind') || 'guide',
		tags: frontmatterValue(f.text, 'tags') ?? '',
		source: f.text,
	}));
	return { categories, tools, posts };
}

function contextMessage(ctx, topic, today) {
	const kind = topic?.kind ?? 'guide';
	const exampleSource = (ctx.posts.find((p) => p.kind === kind && !/Generated automatically/.test(p.source)) ?? ctx.posts[0]).source;
	const example = exampleSource.replace(/^---[\s\S]*?---\s*/, '').replace(/^import .*$/m, '').trim();
	const tags = [...new Set(ctx.posts.flatMap((p) => p.tags.replace(/[[\]]/g, '').split(',').map((t) => t.trim()).filter(Boolean)))].sort();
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
		`Existing tags: ${tags.join(', ')}`,
		'',
		'Here is an existing article, as an example of house style and component usage (frontmatter omitted):',
		'<example>',
		example,
		'</example>',
	].join('\n');
}

/**
 * Asks Claude for an article and validates it, feeding problems back for up to
 * MAX_ATTEMPTS rounds. Returns { article, cost } or throws; never writes anything.
 */
export async function writeArticle({ client, ctx, topic, today, model = DEFAULT_MODEL, effort = DEFAULT_EFFORT, log = console.log }) {
	const rulesCtx = {
		categories: ctx.categories.map((c) => c.id),
		toolSlugs: ctx.tools.map((t) => t.slug),
		postSlugs: ctx.posts.map((p) => p.slug),
	};
	const messages = [{ role: 'user', content: contextMessage(ctx, topic, today) }];
	let inputTokens = 0;
	let outputTokens = 0;
	const costLine = () => {
		const dollars = (inputTokens * PRICE_IN + outputTokens * PRICE_OUT) / 1e6;
		return `Tokens: ${inputTokens} in, ${outputTokens} out (about $${dollars.toFixed(2)} at ${model} list prices).`;
	};

	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
		log(`Attempt ${attempt}: asking ${model}${topic ? ` for "${topic.topic}"` : ' to choose a topic'}.`);
		// Non-streaming keeps CPU use low on Cloudflare Workers; the explicit timeout
		// allows a long generation without the SDK requiring streaming.
		const response = await client.beta.messages.create(
			{
				model,
				max_tokens: 32000,
				betas: ['server-side-fallback-2026-07-01'],
				fallbacks: 'default',
				system: SYSTEM,
				output_config: { effort, format: { type: 'json_schema', schema: articleSchema(rulesCtx.categories) } },
				messages,
			},
			{ timeout: 10 * 60 * 1000 },
		);
		inputTokens += response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0);
		outputTokens += response.usage.output_tokens;

		if (response.stop_reason === 'refusal') {
			throw new Error(`The model declined the request (${response.stop_details?.category ?? 'no category'}). ${costLine()}`);
		}
		let problems;
		let candidate;
		if (response.stop_reason === 'max_tokens') {
			problems = ['The response was cut off at the length limit. Keep the body within 2,000 words.'];
		} else {
			const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
			try {
				candidate = JSON.parse(text);
				problems = validateArticle(candidate, rulesCtx);
			} catch (error) {
				problems = [`The response was not valid JSON: ${error.message}`];
			}
		}
		if (problems.length === 0) {
			log(costLine());
			return { article: candidate, cost: costLine() };
		}
		log(`Attempt ${attempt} rejected: ${problems.join(' | ')}`);
		messages.push({ role: 'assistant', content: response.content });
		messages.push({
			role: 'user',
			content: `The article was rejected by the publishing checks. Fix every problem below and return the complete corrected article in the same JSON format:\n- ${problems.join('\n- ')}`,
		});
	}
	throw new Error(`No valid article after ${MAX_ATTEMPTS} attempts. Nothing was published. ${costLine()}`);
}
