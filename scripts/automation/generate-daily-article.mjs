// Writes one new article with Claude and adds it to src/content/blog/ locally.
//
//   ANTHROPIC_API_KEY=... node scripts/automation/generate-daily-article.mjs
//   node scripts/automation/generate-daily-article.mjs --dry-run   # print, write nothing
//
// The scheduled daily run happens in the Cloudflare Worker in automation-worker/,
// which shares the same writer (article-writer.mjs) and rules (article-rules.mjs).
// This script is for local runs and for .github/workflows/daily-article.yml.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { buildMdxFile, coverSvg } from './article-rules.mjs';
import { DEFAULT_EFFORT, DEFAULT_MODEL, buildSiteContext, writeArticle } from './article-writer.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BLOG = join(ROOT, 'src/content/blog');
const COVERS = join(ROOT, 'src/assets/covers');
const TOPICS = join(ROOT, 'scripts/automation/topics.json');

const dryRun = process.argv.includes('--dry-run');
const today = (process.env.ARTICLE_DATE || new Date().toISOString()).slice(0, 10);

async function readDir(dir, pattern) {
	const names = (await readdir(join(ROOT, dir))).filter((name) => pattern.test(name)).sort();
	return Promise.all(names.map(async (name) => ({ name, text: await readFile(join(ROOT, dir, name), 'utf8') })));
}

async function main() {
	if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
		throw new Error('ANTHROPIC_API_KEY is not set.');
	}
	const ctx = buildSiteContext({
		categories: await readDir('src/content/categories', /\.json$/),
		tools: await readDir('src/content/tools', /\.json$/),
		posts: await readDir('src/content/blog', /\.mdx?$/),
	});
	const queueFile = JSON.parse(await readFile(TOPICS, 'utf8'));
	const topic = queueFile.queue[0] ?? null;

	const { article } = await writeArticle({
		client: new Anthropic(),
		ctx,
		topic,
		today,
		model: process.env.ARTICLE_MODEL || DEFAULT_MODEL,
		effort: process.env.ARTICLE_EFFORT || DEFAULT_EFFORT,
		log: (line) => console.log(`[article] ${line}`),
	});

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
