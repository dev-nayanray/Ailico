// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { SITE_URL, belongsToContentSitemap, isSitemapExcluded } from './src/config/site.ts';

/**
 * Static output only. Everything is prerendered at build time, so no adapter,
 * server runtime or environment is needed on the host.
 *
 * Node requirement: the pinned dependency tree supports Node >= 22.12.0.
 * `.node-version` pins the version Cloudflare's build image uses by default.
 */
export default defineConfig({
	site: SITE_URL,
	output: 'static',
	// Every route builds to `/path/index.html`. Matching that in dev keeps local
	// links and canonical URLs identical to production.
	trailingSlash: 'always',
	compressHTML: true,

	integrations: [
		mdx(),
		sitemap({
			// Article, category, tag and tool pages get their own sitemap with
			// accurate per-page lastmod dates (src/pages/sitemap-content.xml.ts).
			customSitemaps: [`${SITE_URL}/sitemap-content.xml`],
			filter: (page) => {
				const { pathname } = new URL(page);
				return !belongsToContentSitemap(pathname) && !isSitemapExcluded(pathname);
			},
		}),
	],

	vite: {
		plugins: [tailwindcss()],
	},

	// Self-hosted through Astro's fonts API: emits @font-face, preload links and
	// metric-adjusted fallbacks. Files and licenses live in src/assets/fonts.
	fonts: [
		{
			name: 'Petrona',
			cssVariable: '--font-petrona',
			provider: fontProviders.local(),
			display: 'swap',
			fallbacks: ['serif'],
			options: {
				variants: [
					{
						src: ['./src/assets/fonts/Petrona-latin-var.woff2'],
						weight: '100 900',
						style: 'normal',
					},
					{
						src: ['./src/assets/fonts/Petrona-italic-latin-var.woff2'],
						weight: '100 900',
						style: 'italic',
					},
				],
			},
		},
		{
			name: 'Schibsted Grotesk',
			cssVariable: '--font-schibsted',
			provider: fontProviders.local(),
			display: 'swap',
			fallbacks: ['sans-serif'],
			options: {
				variants: [
					{
						src: ['./src/assets/fonts/SchibstedGrotesk-latin-var.woff2'],
						weight: '400 900',
						style: 'normal',
					},
					{
						src: ['./src/assets/fonts/SchibstedGrotesk-italic-latin-var.woff2'],
						weight: '400 900',
						style: 'italic',
					},
				],
			},
		},
	],

	markdown: {
		// Code blocks keep a dark surface in both themes, so one Shiki theme is
		// enough and no theme-switching CSS is required.
		shikiConfig: {
			theme: 'github-dark',
			wrap: true,
		},
	},

	// Content Collection schemas are strict and fail the build on invalid frontmatter.
	// Nothing here needs a server island or client-side router.
	prefetch: false,
});
