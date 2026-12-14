// Daily article Worker.
//
// Every day at 06:17 UTC (wrangler.jsonc) it:
//   1. reads categories, tools, articles and the topic queue from GitHub (one GraphQL query);
//   2. asks Claude for one article and validates it with the same rules as the local
//      script (scripts/automation/article-rules.mjs), with up to 3 fix-up rounds;
//   3. commits the article, its cover and the shortened topic queue to the branch in one
//      commit (createCommitOnBranch). Cloudflare Workers Builds then checks, builds and
//      deploys the site; if the build or verification fails, the live site is unchanged.
//
// If anything fails, nothing is committed and the error is in the Worker's logs.
import Anthropic from '@anthropic-ai/sdk';
import { buildMdxFile, coverSvg } from '../../scripts/automation/article-rules.mjs';
import { DEFAULT_EFFORT, DEFAULT_MODEL, buildSiteContext, writeArticle } from '../../scripts/automation/article-writer.mjs';

const TOPICS_PATH = 'scripts/automation/topics.json';

async function github(env, query, variables) {
	const response = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${env.GITHUB_TOKEN}`,
			'content-type': 'application/json',
			'user-agent': 'ailico-daily-article',
		},
		body: JSON.stringify({ query, variables }),
	});
	const body = await response.json().catch(() => ({}));
	if (!response.ok || body.errors) {
		throw new Error(`GitHub API ${response.status}: ${JSON.stringify(body.errors ?? body).slice(0, 500)}`);
	}
	return body.data;
}

const READ_QUERY = `query($owner: String!, $name: String!, $ref: String!) {
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: $ref) { target { oid } }
    categories: object(expression: "HEAD:src/content/categories") { ...files }
    tools: object(expression: "HEAD:src/content/tools") { ...files }
    posts: object(expression: "HEAD:src/content/blog") { ...files }
    topics: object(expression: "HEAD:${TOPICS_PATH}") { ... on Blob { text } }
  }
}
fragment files on Tree { entries { name object { ... on Blob { text } } } }`;

async function readRepo(env) {
	const [owner, name] = env.GITHUB_REPO.split('/');
	const branch = env.GITHUB_BRANCH || 'main';
	// HEAD in the expressions is the default branch; the query is pinned to the branch below.
	const query = READ_QUERY.replaceAll('HEAD:', `${branch}:`);
	const { repository: repo } = await github(env, query, { owner, name, ref: `refs/heads/${branch}` });
	if (!repo?.ref) throw new Error(`Branch ${branch} not found in ${env.GITHUB_REPO}.`);
	const list = (tree, pattern) =>
		(tree?.entries ?? []).filter((e) => pattern.test(e.name) && typeof e.object?.text === 'string').map((e) => ({ name: e.name, text: e.object.text }));
	return {
		headOid: repo.ref.target.oid,
		files: {
			categories: list(repo.categories, /\.json$/),
			tools: list(repo.tools, /\.json$/),
			posts: list(repo.posts, /\.mdx?$/),
		},
		topicsText: repo.topics?.text ?? '{"queue":[]}',
	};
}

const base64 = (text) => {
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(binary);
};

async function commit(env, headOid, message, files) {
	const branch = env.GITHUB_BRANCH || 'main';
	const data = await github(
		env,
		`mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid url } } }`,
		{
			input: {
				branch: { repositoryNameWithOwner: env.GITHUB_REPO, branchName: branch },
				expectedHeadOid: headOid,
				message: { headline: message },
				fileChanges: { additions: files.map(({ path, text }) => ({ path, contents: base64(text) })) },
			},
		},
	);
	return data.createCommitOnBranch.commit;
}

export async function run(env, { dryRun = false, log = console.log } = {}) {
	for (const key of ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN', 'GITHUB_REPO']) {
		if (!env[key]) throw new Error(`${key} is not set on the Worker.`);
	}
	const today = new Date().toISOString().slice(0, 10);
	const { headOid, files, topicsText } = await readRepo(env);
	const ctx = buildSiteContext(files);

	if (!dryRun && files.posts.some((f) => f.text.includes(`daily AI workflow on ${today}.`))) {
		log(`An article generated on ${today} already exists; nothing to do.`);
		return { skipped: true };
	}

	const queueFile = JSON.parse(topicsText);
	const topic = queueFile.queue?.[0] ?? null;
	const { article, cost } = await writeArticle({
		client: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }),
		ctx,
		topic,
		today,
		model: env.ARTICLE_MODEL || DEFAULT_MODEL,
		effort: env.ARTICLE_EFFORT || DEFAULT_EFFORT,
		log,
	});

	const changes = [
		{ path: `src/content/blog/${article.slug}.mdx`, text: buildMdxFile(article, { date: today }) },
		{ path: `src/assets/covers/${article.slug}.svg`, text: coverSvg(article.slug) },
	];
	if (topic) {
		queueFile.queue.shift();
		changes.push({ path: TOPICS_PATH, text: `${JSON.stringify(queueFile, null, '\t')}\n` });
	}
	if (dryRun) {
		log(`Dry run: would commit ${changes.map((c) => c.path).join(', ')}`);
		return { dryRun: true, slug: article.slug, title: article.title, mdx: changes[0].text, cost };
	}
	const result = await commit(env, headOid, `Add daily article: ${article.title}`, changes);
	log(`Committed ${result.oid}: ${article.slug}. ${cost}`);
	return { slug: article.slug, title: article.title, commit: result.url, cost };
}

function authorised(request, env) {
	const header = request.headers.get('authorization') ?? '';
	return Boolean(env.RUN_TOKEN) && header === `Bearer ${env.RUN_TOKEN}`;
}

export default {
	async scheduled(_controller, env) {
		await run(env);
	},

	// Manual runs (optional): POST /run, or /run?dry=1 to see the article without committing.
	// Requires the RUN_TOKEN secret; without it the Worker answers 404 to everything.
	async fetch(request, env) {
		const url = new URL(request.url);
		if (request.method !== 'POST' || url.pathname !== '/run' || !authorised(request, env)) {
			return new Response('Not found', { status: 404 });
		}
		const lines = [];
		try {
			const result = await run(env, { dryRun: url.searchParams.get('dry') === '1', log: (l) => { lines.push(l); console.log(l); } });
			return Response.json({ ok: true, log: lines, ...result });
		} catch (error) {
			console.error(error);
			return Response.json({ ok: false, log: lines, error: error.message }, { status: 500 });
		}
	},
};
