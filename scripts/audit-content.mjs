// Editorial and launch-readiness audit. Lists what still needs a human:
//
//   npm run audit
//
// - <VerifyNote> markers still present in articles (claims awaiting a source)
// - tool listings that are unverified or whose verification is older than 180 days
// - affiliate configuration on tools and articles
// - drafts and scheduled (future-dated) articles
// - owner facts missing from src/config/site.ts (legal entity, contact email…)
// - social profiles not configured
// - integrations configured through .env
//
// This script reports; it never fails the build. Use it before launch and
// before each content update.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

const sections = [];
const section = (title, lines) => sections.push({ title, lines });

function frontmatter(source) {
	return source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
}

async function auditArticles() {
	const dir = join(ROOT, 'src/content/blog');
	const verify = [];
	const drafts = [];
	const scheduled = [];
	const affiliate = [];
	const notes = [];
	for (const file of (await readdir(dir, { recursive: true })).filter((f) => /\.(md|mdx)$/i.test(f))) {
		const source = await readFile(join(dir, file), 'utf8');
		const fm = frontmatter(source);
		if (/^draft:\s*true/m.test(fm)) drafts.push(file);
		const published = fm.match(/^publishedAt:\s*['"]?([^'"\r\n]+)/m)?.[1];
		if (published && new Date(published).getTime() > now) scheduled.push(`${file} (publishes ${published})`);
		if (/^affiliateDisclosure:\s*true/m.test(fm)) affiliate.push(file);
		const editorBlock = fm.match(/^editorNotes:\r?\n((?:\s+-.*\r?\n?)+)/m)?.[1];
		if (editorBlock) {
			for (const line of editorBlock.split(/\r?\n/).filter(Boolean)) notes.push(`${file}: ${line.replace(/^\s+-\s+/, '')}`);
		}
		for (const match of source.matchAll(/<VerifyNote\s+note=(?:"([^"]+)"|'([^']+)'|\{["'`]([^"'`]+)["'`]\})/g)) {
			verify.push(`${file}: ${match[1] ?? match[2] ?? match[3]}`);
		}
	}
	section(`Claims marked for verification (${verify.length})`, verify);
	section(`Drafts (${drafts.length})`, drafts);
	section(`Scheduled articles (${scheduled.length})`, scheduled);
	section(`Articles with affiliate disclosure enabled (${affiliate.length})`, affiliate);
	section(`Editor notes (${notes.length})`, notes);
}

async function auditTools() {
	const dir = join(ROOT, 'src/content/tools');
	const unverified = [];
	const stale = [];
	const affiliate = [];
	for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json'))) {
		const tool = JSON.parse(await readFile(join(dir, file), 'utf8'));
		if (tool.verifiedStatus !== 'verified') {
			unverified.push(`${tool.name} (${file})`);
		} else if (!tool.lastVerified || now - new Date(tool.lastVerified).getTime() > 180 * DAY) {
			stale.push(`${tool.name}: last verified ${tool.lastVerified ?? 'never'}`);
		}
		if (tool.affiliate) affiliate.push(`${tool.name}: ${tool.affiliate.network ?? 'network not named'}`);
	}
	section(`Unverified tool listings (${unverified.length})`, unverified);
	section(`Tool listings due for re-verification (${stale.length})`, stale);
	section(`Tools with an affiliate URL (${affiliate.length})`, affiliate);
}

async function auditSiteConfig() {
	const source = await readFile(join(ROOT, 'src/config/site.ts'), 'utf8');
	const legalBlock = source.match(/export const legal = \{([\s\S]*?)\} as const/)?.[1] ?? '';
	const missing = [...legalBlock.matchAll(/^\s+(\w+):\s*''/gm)].map((m) => `legal.${m[1]} is empty (src/config/site.ts)`);
	section(`Owner facts missing from the legal pages (${missing.length})`, missing);

	const socialBlock = source.match(/socialLinks[^=]*=\s*\{([\s\S]*?)\}/)?.[1] ?? '';
	const social = [...socialBlock.matchAll(/^\s+(\w+):\s*'([^']*)'/gm)];
	const configured = social.filter((m) => m[2]).map((m) => m[1]);
	section('Social profiles', [configured.length ? `Configured: ${configured.join(', ')}` : 'None configured (footer shows no social links)']);
}

async function auditEnv() {
	let env = '';
	try {
		env = await readFile(join(ROOT, '.env'), 'utf8');
	} catch {
		// No .env: everything is off.
	}
	const keys = ['PUBLIC_GA4_MEASUREMENT_ID', 'PUBLIC_ADSENSE_PUBLISHER_ID', 'PUBLIC_NEWSLETTER_FORM_ACTION', 'PUBLIC_CONTACT_FORM_ACTION'];
	const lines = keys.map((key) => {
		const set = new RegExp(`^${key}=\\S+`, 'm').test(env) || Boolean(process.env[key]);
		return `${key}: ${set ? 'set' : 'not set (feature off)'}`;
	});
	section('Integrations (local .env / environment)', lines);
}

await auditArticles();
await auditTools();
await auditSiteConfig();
await auditEnv();

for (const { title, lines } of sections) {
	console.log(`\n${title}`);
	if (lines.length === 0) {
		console.log('  —');
	}
	for (const line of lines) {
		console.log(`  • ${line}`);
	}
}
console.log('');
