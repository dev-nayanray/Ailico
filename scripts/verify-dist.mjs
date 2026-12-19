// Verifies the production build in dist/. Run after `npm run build`:
//
//   npm run verify
//
// Checks, for every generated HTML page:
//   - exactly one <h1>, no skipped heading levels, <main> landmark, lang attribute
//   - one absolute canonical URL that matches the page's own path (404 excepted)
//   - unique <title> and meta description across indexable pages
//   - Open Graph / Twitter tags present, og:image file exists
//   - every JSON-LD block parses
//   - every internal link, image and script resolves to a file in dist/
//   - every <img> has an alt attribute and width/height
//   - external links opened in a new tab carry rel="noopener"
// And site-wide:
//   - required routes exist
//   - sitemap(s) are well-formed and list only existing, indexable pages
//   - RSS feed is well-formed and lists only existing articles
//   - draft articles never appear anywhere in the output
//   - no AdSense / GA tags when they are not configured
//
// Exits with code 1 when any check fails.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const DIST = join(ROOT, 'dist');
const ORIGIN = 'https://ailico.top';

const REQUIRED_ROUTES = [
	'/',
	'/blog/',
	'/tools/',
	'/reviews/',
	'/search/',
	'/about/',
	'/contact/',
	'/privacy-policy/',
	'/terms/',
	'/affiliate-disclosure/',
	'/editorial-policy/',
	'/disclaimer/',
	'/cookie-policy/',
	'/categories/',
	'/sitemap/',
	'/404.html',
	'/rss.xml',
	'/sitemap-index.xml',
	'/robots.txt',
	'/search-index.json',
];

const errors = [];
const warnings = [];
const fail = (page, message) => errors.push(`${page}: ${message}`);
const warn = (page, message) => warnings.push(`${page}: ${message}`);

async function walk(dir) {
	const out = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			out.push(...(await walk(full)));
		} else {
			out.push(full);
		}
	}
	return out;
}

async function exists(path) {
	try {
		await stat(path);
		return true;
	} catch {
		return false;
	}
}

/** Maps a site path to the file that serves it. */
function fileForPath(pathname) {
	const clean = decodeURIComponent(pathname.split(/[?#]/)[0]);
	if (clean.endsWith('/')) {
		return join(DIST, clean, 'index.html');
	}
	return join(DIST, clean);
}

/** Site path for a dist file: dist/blog/x/index.html -> /blog/x/ */
function pathForFile(file) {
	const rel = relative(DIST, file).split(sep).join('/');
	if (rel === 'index.html') {
		return '/';
	}
	if (rel.endsWith('/index.html')) {
		return `/${rel.slice(0, -'index.html'.length)}`;
	}
	return `/${rel}`;
}

const attr = (tag, name) => {
	const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
	return match ? (match[1] ?? match[2] ?? match[3] ?? '') : undefined;
};

const decode = (value) =>
	value
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');

function metaContent(html, key, value) {
	for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
		if (attr(tag, key) === value) {
			return decode(attr(tag, 'content') ?? '');
		}
	}
	return undefined;
}

async function readDrafts() {
	const drafts = [];
	const dir = join(ROOT, 'src/content/blog');
	for (const file of await readdir(dir, { recursive: true })) {
		if (!/\.(md|mdx)$/i.test(file)) {
			continue;
		}
		const source = await readFile(join(dir, file), 'utf8');
		const fm = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
		if (/^draft:\s*true\s*$/m.test(fm)) {
			const slug = fm.match(/^slug:\s*['"]?([^'"\r\n]+)/m)?.[1] ?? file.split(/[\\/]/).pop().replace(/\.(md|mdx)$/i, '');
			drafts.push(slug.trim());
		}
	}
	return drafts;
}

async function main() {
	if (!(await exists(DIST))) {
		console.error('dist/ does not exist. Run `npm run build` first.');
		process.exit(1);
	}

	const files = await walk(DIST);
	// Search engine ownership files (e.g. googleXXXX.html) are not site pages.
	const htmlFiles = files.filter((file) => file.endsWith('.html') && !/[\\/]google[0-9a-f]+\.html$/.test(file));
	const titles = new Map();
	const descriptions = new Map();
	const drafts = await readDrafts();
	// The owner added the AdSense site code (ca-pub-1361973316661513) to every page's head in BaseLayout.astro.
	const OWNER_ADSENSE_CLIENT = 'ca-pub-1361973316661513';
	const adsConfigured = Boolean(process.env.PUBLIC_ADSENSE_PUBLISHER_ID) || Boolean(OWNER_ADSENSE_CLIENT);
	const gaConfigured = Boolean(process.env.PUBLIC_GA4_MEASUREMENT_ID);
	let internalLinks = 0;

	for (const route of REQUIRED_ROUTES) {
		if (!(await exists(fileForPath(route)))) {
			fail(route, 'required route is missing');
		}
	}

	for (const file of htmlFiles) {
		const page = pathForFile(file);
		const html = await readFile(file, 'utf8');
		const is404 = page === '/404.html';
		const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);

		// Document basics.
		if (!/<html[^>]*\slang="[a-z]{2}/i.test(html)) fail(page, 'missing <html lang>');
		if (!/<main\b/i.test(html)) fail(page, 'missing <main> landmark');
		const h1s = html.match(/<h1\b/gi)?.length ?? 0;
		if (h1s !== 1) fail(page, `expected exactly one <h1>, found ${h1s}`);

		// Heading order: never jump more than one level deeper.
		let previous = 0;
		for (const match of html.matchAll(/<h([1-6])\b/gi)) {
			const level = Number(match[1]);
			if (previous && level > previous + 1) {
				fail(page, `heading level skips from h${previous} to h${level}`);
				break;
			}
			previous = level;
		}

		// Title and description.
		const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? '');
		const description = metaContent(html, 'name', 'description');
		if (!title) fail(page, 'missing <title>');
		if (!description) fail(page, 'missing meta description');
		if (!noindex && !is404) {
			if (titles.has(title)) fail(page, `duplicate <title> also used by ${titles.get(title)}`);
			titles.set(title, page);
			if (description) {
				if (descriptions.has(description)) fail(page, `duplicate description also used by ${descriptions.get(description)}`);
				descriptions.set(description, page);
			}
		}

		// Canonical.
		const canonicals = (html.match(/<link\b[^>]*rel="canonical"[^>]*>/gi) ?? []).map((tag) => attr(tag, 'href'));
		if (noindex) {
			// Noindex pages deliberately carry no canonical (see SEO.astro).
			if (canonicals.length) fail(page, 'noindex page should not declare a canonical');
		} else if (!is404) {
			if (canonicals.length !== 1) {
				fail(page, `expected one canonical link, found ${canonicals.length}`);
			} else if (canonicals[0] !== `${ORIGIN}${page}`) {
				// Paginated or filtered views may point elsewhere on purpose; flag for review.
				fail(page, `canonical ${canonicals[0]} does not match ${ORIGIN}${page}`);
			}
		}

		// Social metadata.
		for (const [key, name] of [
			['property', 'og:title'],
			['property', 'og:description'],
			['property', 'og:url'],
			['property', 'og:image'],
			['name', 'twitter:card'],
		]) {
			if (!is404 && !(noindex && name === 'og:url') && !metaContent(html, key, name)) fail(page, `missing ${name}`);
		}
		const ogImage = metaContent(html, 'property', 'og:image');
		if (ogImage) {
			if (!ogImage.startsWith(`${ORIGIN}/`)) {
				fail(page, `og:image is not an absolute ${ORIGIN} URL: ${ogImage}`);
			} else if (!(await exists(fileForPath(new URL(ogImage).pathname)))) {
				fail(page, `og:image file does not exist: ${ogImage}`);
			}
		}

		// Structured data.
		for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
			try {
				const data = JSON.parse(match[1]);
				const text = JSON.stringify(data);
				if (/aggregateRating|"reviewRating"/i.test(text)) fail(page, 'JSON-LD contains a rating');
			} catch (error) {
				fail(page, `JSON-LD does not parse: ${error.message}`);
			}
		}

		// Images.
		for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
			if (attr(tag, 'alt') === undefined) fail(page, `<img> without alt: ${tag.slice(0, 80)}`);
			if (!attr(tag, 'width') || !attr(tag, 'height')) warn(page, `<img> without width/height: ${tag.slice(0, 80)}`);
		}

		// Links and assets.
		const refs = [];
		for (const match of html.matchAll(/<(a|link|script|img|source)\b[^>]*>/gi)) {
			const tag = match[0];
			const tagName = match[1].toLowerCase();
			for (const name of ['href', 'src']) {
				const value = attr(tag, name);
				if (value !== undefined) refs.push({ tag, tagName, value: decode(value) });
			}
			const srcset = attr(tag, 'srcset');
			if (srcset) {
				for (const part of decode(srcset).split(',')) {
					refs.push({ tag, tagName, value: part.trim().split(/\s+/)[0] });
				}
			}
		}
		for (const { tag, tagName, value } of refs) {
			if (!value || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('tel:') || value.startsWith('data:')) {
				continue;
			}
			let url;
			try {
				url = new URL(value, `${ORIGIN}${page}`);
			} catch {
				fail(page, `unparseable URL: ${value}`);
				continue;
			}
			if (url.origin === ORIGIN) {
				// Canonical/og/alternate links point at the live origin; only check the path exists.
				if (url.pathname.startsWith('/search/') && url.search) continue;
				internalLinks += 1;
				if (!(await exists(fileForPath(url.pathname)))) {
					fail(page, `broken internal reference: ${value}`);
				}
				if (tagName === 'a' && !url.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
					fail(page, `internal link without trailing slash: ${value}`);
				}
			} else if (tagName === 'a' && attr(tag, 'target') === '_blank') {
				const rel = attr(tag, 'rel') ?? '';
				if (!/noopener/.test(rel)) fail(page, `external link opens a new tab without rel="noopener": ${value}`);
			}
		}

		// Monetisation must stay off until configured.
		if (!adsConfigured && /adsbygoogle|pagead2\.googlesyndication/.test(html)) {
			fail(page, 'AdSense markup present although PUBLIC_ADSENSE_PUBLISHER_ID is not set');
		}
		if (!gaConfigured && /googletagmanager\.com\/gtag/.test(html)) {
			fail(page, 'Google Analytics tag present although PUBLIC_GA4_MEASUREMENT_ID is not set');
		}

		// Drafts.
		for (const draft of drafts) {
			if (html.includes(`/blog/${draft}/`)) fail(page, `links to draft article "${draft}"`);
		}
	}

	for (const draft of drafts) {
		if (await exists(join(DIST, 'blog', draft))) fail(`/blog/${draft}/`, 'draft article was built');
	}

	// Sitemaps.
	const sitemapFiles = files.filter((file) => /sitemap[^/\\]*\.xml$/.test(file));
	const sitemapUrls = new Set();
	for (const file of sitemapFiles) {
		const xml = await readFile(file, 'utf8');
		const name = pathForFile(file);
		if (!xml.startsWith('<?xml')) fail(name, 'missing XML declaration');
		if (!/<(urlset|sitemapindex)\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(xml)) {
			fail(name, 'missing sitemap namespace');
		}
		for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
			const loc = match[1];
			if (!loc.startsWith(`${ORIGIN}/`)) {
				fail(name, `non-canonical <loc>: ${loc}`);
				continue;
			}
			const path = new URL(loc).pathname;
			if (!(await exists(fileForPath(path)))) fail(name, `lists a missing page: ${loc}`);
			if (/^\/(404|search)/.test(path)) fail(name, `lists an excluded page: ${loc}`);
			if (drafts.some((draft) => path === `/blog/${draft}/`)) fail(name, `lists a draft: ${loc}`);
			if (/<urlset/.test(xml)) {
				if (sitemapUrls.has(loc)) fail(name, `URL listed twice across sitemaps: ${loc}`);
				sitemapUrls.add(loc);
			}
		}
	}
	for (const file of htmlFiles) {
		const page = pathForFile(file);
		const html = await readFile(file, 'utf8');
		const indexable = page !== '/404.html' && !page.startsWith('/search/') && !/name="robots"[^>]+noindex/i.test(html);
		if (indexable && !sitemapUrls.has(`${ORIGIN}${page}`)) warn(page, 'indexable page missing from sitemaps');
	}

	// RSS.
	const rss = await readFile(join(DIST, 'rss.xml'), 'utf8').catch(() => '');
	if (rss) {
		if (!/<rss\b[^>]*version="2\.0"/.test(rss) || !/<channel>/.test(rss)) fail('/rss.xml', 'not an RSS 2.0 document');
		const items = [...rss.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g)].map((m) => m[1]);
		if (items.length === 0) fail('/rss.xml', 'feed has no items');
		for (const link of items) {
			if (!(await exists(fileForPath(new URL(link).pathname)))) fail('/rss.xml', `item links to missing page: ${link}`);
		}
	}

	// Search index.
	const index = await readFile(join(DIST, 'search-index.json'), 'utf8').catch(() => '');
	if (index) {
		try {
			const docs = JSON.parse(index);
			const list = Array.isArray(docs) ? docs : (docs.documents ?? docs.docs ?? []);
			for (const doc of list) {
				if (doc.url && !(await exists(fileForPath(doc.url)))) fail('/search-index.json', `entry points to missing page: ${doc.url}`);
				if (drafts.includes(doc.slug)) fail('/search-index.json', `contains draft ${doc.slug}`);
			}
		} catch (error) {
			fail('/search-index.json', `does not parse: ${error.message}`);
		}
	}

	console.log(`Checked ${htmlFiles.length} HTML pages, ${internalLinks} internal references, ${sitemapUrls.size} sitemap URLs.`);
	if (warnings.length) {
		console.log(`\n${warnings.length} warning(s):`);
		for (const message of warnings) console.log(`  ! ${message}`);
	}
	if (errors.length) {
		console.error(`\n${errors.length} error(s):`);
		for (const message of errors) console.error(`  ✗ ${message}`);
		process.exit(1);
	}
	console.log('\nAll checks passed.');
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
