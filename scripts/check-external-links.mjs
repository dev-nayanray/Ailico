// Checks outbound links against the live web and reports what could not be confirmed.
//
//   node scripts/check-external-links.mjs            # scan content + built pages
//   node scripts/check-external-links.mjs --json     # machine-readable output
//
// A 200 response confirms the URL resolves. 403/405/429 usually mean the site
// blocks automated requests, not that the link is broken; those are reported
// separately as "blocked" so nobody has to guess.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const EXTERNAL = /\bhttps?:\/\/[^\s"'<>)\]}]+/g;
const SKIP_HOSTS = ['ailico.top', 'example.com', 'www.example.com', 'localhost', 'schema.org', 'www.w3.org'];

const roots = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const asJson = process.argv.includes('--json');
const scanDirs = roots.length ? roots : ['src/content', 'src/pages', 'src/components', 'src/config', 'public/robots.txt'];

async function collect(target, urls) {
	let stat;
	try {
		stat = await readFile(target, 'utf8').then((text) => ({ text, isDir: false }));
	} catch {
		stat = { isDir: true };
	}
	if (stat.isDir) {
		for (const entry of await readdir(target, { withFileTypes: true })) {
			if (entry.name.startsWith('.')) {
				continue;
			}
			await collect(join(target, entry.name), urls);
		}
		return;
	}
	const matches = stat.text.match(EXTERNAL) ?? [];
	for (const url of matches) {
		const cleaned = url.replace(/[.,;:]+$/, '');
		// Template literals in source (e.g. `?id=${value}`) are not real URLs.
		if (cleaned.includes('${')) {
			continue;
		}
		try {
			const parsed = new URL(cleaned);
			if (!SKIP_HOSTS.includes(parsed.hostname)) {
				urls.add(cleaned);
			}
		} catch {
			// Not a valid URL (e.g. inside a comment); nothing to check.
		}
	}
}

const urls = new Set();
for (const dir of scanDirs) {
	await collect(dir, urls);
}

const UA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function check(url) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 20000);
	try {
		let response = await fetch(url, {
			method: 'HEAD',
			redirect: 'follow',
			headers: { 'user-agent': UA, accept: 'text/html,*/*' },
			signal: controller.signal,
		});
		if (response.status === 405 || response.status === 403) {
			// Some servers reject HEAD; retry once with GET.
			response = await fetch(url, {
				method: 'GET',
				redirect: 'follow',
				headers: { 'user-agent': UA, accept: 'text/html,*/*' },
				signal: controller.signal,
			});
			try {
				await response.body?.cancel();
			} catch {
				// Body is not needed.
			}
		}
		const status = response.status;
		const ok = status >= 200 && status < 300;
		const blocked = !ok && [401, 403, 405, 406, 429, 999].includes(status);
		return { url, status, finalUrl: response.url, result: ok ? 'ok' : blocked ? 'blocked' : 'broken' };
	} catch (error) {
		return { url, status: 0, finalUrl: '', result: 'error', error: error.name === 'AbortError' ? 'timeout' : String(error.cause?.code ?? error.message) };
	} finally {
		clearTimeout(timer);
	}
}

const queue = [...urls].sort();
const results = [];
const CONCURRENCY = 6;
let next = 0;
async function worker() {
	while (next < queue.length) {
		const index = next++;
		results[index] = await check(queue[index]);
	}
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const count = (result) => results.filter((entry) => entry.result === result).length;
const summary = { total: results.length, ok: count('ok'), blocked: count('blocked'), broken: count('broken'), error: count('error') };

if (asJson) {
	console.log(JSON.stringify({ summary, results }, null, 2));
} else {
	for (const entry of results) {
		const note =
			entry.result === 'ok'
				? String(entry.status)
				: entry.result === 'blocked'
					? `${entry.status} (blocks automated requests; check by hand)`
					: entry.result === 'broken'
						? `${entry.status} HTTP error`
						: `${entry.error ?? 'network error'}`;
		console.log(`${entry.result.padEnd(8)} ${note.padEnd(48)} ${entry.url}`);
	}
	console.log(`\n${summary.total} outbound URLs: ${summary.ok} ok, ${summary.blocked} blocked, ${summary.broken} broken, ${summary.error} errors`);
}

process.exitCode = summary.broken > 0 || summary.error > 0 ? 1 : 0;
