// Generates the brand mark, favicons and Open Graph images.
//
//   npm run assets:og
//
// Runs automatically before `npm run build` (the "prebuild" script), so every
// article always has a matching /images/og/<slug>.jpg. Output is deterministic:
// rerunning with unchanged content produces the same files.
//
// Text is drawn by librsvg (through sharp) with generic serif/sans fonts, so the
// images do not depend on the site's web fonts being installed on the build host.
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const BLOG_DIR = join(ROOT, 'src/content/blog');
const CATEGORY_DIR = join(ROOT, 'src/content/categories');
const PUBLIC = join(ROOT, 'public');

const NAVY = '#0E2342';
const LIME = '#CDF46D';
const CREAM = '#F4F1EA';
const BLUE = '#9CC2FF';

/** The brand mark: a navy tile with a geometric lowercase "a" and the lime dot. */
function markSvg(size = 512) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
  <rect width="512" height="512" rx="112" fill="${NAVY}"/>
  <circle cx="228" cy="284" r="98" fill="none" stroke="${CREAM}" stroke-width="52"/>
  <rect x="300" y="170" width="52" height="214" rx="26" fill="${CREAM}"/>
  <circle cx="406" cy="358" r="34" fill="${LIME}"/>
</svg>
`;
}

function escapeXml(value) {
	return value.replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]);
}

/** Greedy word wrap by an approximate character budget per line. */
function wrap(text, maxChars, maxLines) {
	const words = text.split(/\s+/);
	const lines = [];
	let line = '';
	for (const word of words) {
		const candidate = line ? `${line} ${word}` : word;
		if (candidate.length > maxChars && line) {
			lines.push(line);
			line = word;
		} else {
			line = candidate;
		}
	}
	if (line) {
		lines.push(line);
	}
	if (lines.length > maxLines) {
		const kept = lines.slice(0, maxLines);
		kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.:;]+$/, '')}…`;
		return kept;
	}
	return lines;
}

function ogSvg({ title, eyebrow }) {
	const fontSize = title.length > 70 ? 60 : title.length > 45 ? 70 : 80;
	const maxChars = fontSize === 60 ? 32 : fontSize === 70 ? 28 : 24;
	const lines = wrap(title, maxChars, 4);
	const lineHeight = Math.round(fontSize * 1.14);
	const blockHeight = lines.length * lineHeight;
	const startY = 330 - blockHeight / 2 + fontSize * 0.8;
	const tspans = lines
		.map((line, i) => `<tspan x="80" y="${Math.round(startY + i * lineHeight)}">${escapeXml(line)}</tspan>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="${NAVY}"/>
  <circle cx="1080" cy="110" r="200" fill="${LIME}" opacity="0.95"/>
  <circle cx="1080" cy="110" r="70" fill="${NAVY}"/>
  <text x="80" y="110" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="26" font-weight="600" letter-spacing="3" fill="${BLUE}">${escapeXml(eyebrow.toUpperCase())}</text>
  <text font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="500" fill="${CREAM}">${tspans}</text>
  <text x="80" y="560" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="${CREAM}">Ailico</text>
  <circle cx="190" cy="550" r="8" fill="${LIME}"/>
  <text x="1120" y="560" text-anchor="end" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="24" fill="${BLUE}">ailico.top</text>
</svg>`;
}

/** Minimal frontmatter reader: only flat `key: value` lines are needed here. */
function readFrontmatter(source) {
	const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
	const data = {};
	if (!match) {
		return data;
	}
	for (const line of match[1].split(/\r?\n/)) {
		const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
		if (kv) {
			data[kv[1]] = kv[2].trim().replace(/^(['"])(.*)\1$/, '$2');
		}
	}
	return data;
}

function slugOf(fileName, data) {
	const raw = data.slug || fileName.replace(/\.(md|mdx)$/i, '');
	return raw
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Builds a 32x32 .ico that wraps a PNG (supported by every current browser). */
function pngToIco(png) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(1, 4);
	const entry = Buffer.alloc(16);
	entry.writeUInt8(32, 0);
	entry.writeUInt8(32, 1);
	entry.writeUInt8(0, 2);
	entry.writeUInt8(0, 3);
	entry.writeUInt16LE(1, 4);
	entry.writeUInt16LE(32, 6);
	entry.writeUInt32LE(png.length, 8);
	entry.writeUInt32LE(22, 12);
	return Buffer.concat([header, entry, png]);
}

async function main() {
	await mkdir(join(PUBLIC, 'favicon'), { recursive: true });
	await mkdir(join(PUBLIC, 'images/og'), { recursive: true });

	// Brand mark and favicons.
	const mark = markSvg();
	await writeFile(join(PUBLIC, 'images/ailico-mark.svg'), mark);
	await writeFile(join(PUBLIC, 'favicon/favicon.svg'), mark);
	await sharp(Buffer.from(mark)).resize(512, 512).png().toFile(join(PUBLIC, 'images/ailico-mark.png'));
	// Apple touch icons are shown on a square; iOS rounds the corners itself.
	const square = mark.replace('rx="112"', 'rx="0"');
	await sharp(Buffer.from(square)).resize(180, 180).png().toFile(join(PUBLIC, 'favicon/apple-touch-icon.png'));
	const png32 = await sharp(Buffer.from(mark)).resize(32, 32).png().toBuffer();
	await writeFile(join(PUBLIC, 'favicon/favicon.ico'), pngToIco(png32));

	// Category names, for the eyebrow line.
	const categories = new Map();
	for (const file of await readdir(CATEGORY_DIR)) {
		if (file.endsWith('.json')) {
			const data = JSON.parse(await readFile(join(CATEGORY_DIR, file), 'utf8'));
			categories.set(file.replace(/\.json$/, ''), data.name);
		}
	}

	// Default site image.
	await sharp(Buffer.from(ogSvg({ title: 'Find Better AI Tools. Work Smarter.', eyebrow: 'AI. Software. Smarter Work.' })))
		.jpeg({ quality: 86, mozjpeg: true })
		.toFile(join(PUBLIC, 'images/og/default.jpg'));

	// One image per public article. Drafts are skipped so their titles never ship
	// in a guessable public file; images of removed or drafted articles are pruned.
	let count = 0;
	const keep = new Set(['default.jpg']);
	for (const file of await readdir(BLOG_DIR, { recursive: true })) {
		if (!/\.(md|mdx)$/i.test(file)) {
			continue;
		}
		const source = await readFile(join(BLOG_DIR, file), 'utf8');
		const data = readFrontmatter(source);
		if (!data.title || data.draft === 'true') {
			continue;
		}
		const slug = slugOf(file.split(/[\\/]/).pop(), data);
		const eyebrow = categories.get(data.category) ?? 'Ailico';
		await sharp(Buffer.from(ogSvg({ title: data.title, eyebrow })))
			.jpeg({ quality: 86, mozjpeg: true })
			.toFile(join(PUBLIC, `images/og/${slug}.jpg`));
		keep.add(`${slug}.jpg`);
		count += 1;
	}
	for (const file of await readdir(join(PUBLIC, 'images/og'))) {
		if (file.endsWith('.jpg') && !keep.has(file)) {
			await unlink(join(PUBLIC, 'images/og', file));
		}
	}

	console.log(`[assets:og] Wrote brand mark, favicons, default OG image and ${count} article OG images.`);
}

main().catch((error) => {
	console.error('[assets:og] Failed:', error);
	process.exit(1);
});
