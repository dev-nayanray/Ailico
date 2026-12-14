# Ailico

**AI. Software. Smarter Work.** An editorial site for AI tools, software reviews, comparisons and practical guides, at [ailico.top](https://ailico.top).

Static Astro site: no server, no database, no accounts. It builds to plain HTML/CSS/JS in `dist/` and runs on Cloudflare's free tier as the Worker `ailico` (static assets), served at https://ailico.top.

## Quick start

Requirements: **Node.js 22.12 or newer** (`.node-version` pins the version used on Cloudflare) and npm 9.6.5+.

```bash
npm install          # install pinned dependencies
npm run dev          # http://localhost:4321 with live reload (drafts visible)
npm run build        # generate images, then build the production site into dist/
npm run preview      # serve dist/ locally, exactly as it will be deployed
```

### All scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server. Drafts and future-dated posts are visible. |
| `npm run build` | Runs `assets:og` (via `prebuild`), then `astro build`. Fails on invalid frontmatter. |
| `npm run preview` | Serves the production build. |
| `npm run check` | TypeScript and Astro diagnostics (`astro check`). |
| `npm test` | Unit tests for URL, search, related-post, affiliate, pagination and schema logic. |
| `npm run verify` | Checks `dist/`: routes, internal links, canonicals, duplicate titles, headings, JSON-LD, sitemap, RSS, draft leakage, ad/analytics tags. |
| `npm run audit` | Editorial checklist: claims awaiting verification, tool listings due for re-checking, missing legal facts, integration status. |
| `npm run links` | Checks outbound links against the live web (needs network). |
| `npm run assets:og` | Regenerates favicons, logo and Open Graph images. |
| `npm run article:dry-run` | Generates one article with Claude and prints it without writing anything (needs `ANTHROPIC_API_KEY`). |
| `npm run ci` | `check` + `test` + `build` + `verify` in one go. |

## Architecture

```
src/
  components/
    blog/          Article UI + editorial MDX components (Callout, ComparisonTable, ProsCons, VerifyNote…)
    layout/        Header, Footer
    monetization/  AdSlot, AffiliateLink, AffiliateDisclosure, ProductCard, CtaButton, ConsentGate
    seo/           SEO (<head> metadata), Breadcrumb
    tools/         ToolCard, ToolBadge, ToolLink
    ui/            CoverImage, Icon, Pagination, SectionHeader, OwnerNote
  config/
    site.ts          Site identity, navigation, homepage counts, legal facts, social links
    integrations.ts  GA4 / AdSense / newsletter / contact form, all opt-in via PUBLIC_* env vars
    taxonomies.ts    Article kinds, tool categories, pricing models, platforms
  content/
    blog/          Articles (.md / .mdx)
    tools/         AI tools directory (.json)
    categories/    Article categories (.json)
    authors/       Author profiles (.json)
  content.config.ts  Strict Zod schemas for every collection
  layouts/         BaseLayout (shell), ArchiveLayout, ProseLayout
  pages/           Routes (see below)
  scripts/         Small client scripts: theme + menu, search, tool filters, consent
  styles/global.css  Design tokens (CSS variables, light/dark) + prose styles
  utils/           Pure functions: content access, URLs, search, schema, dates, text
public/            robots.txt, _headers, favicons, generated images
scripts/           Build-time Node scripts (images, verify, audit, link check)
tests/             node:test unit tests
docs/              Configuration and deployment guides
```

### Routes

| Route | Source |
| --- | --- |
| `/` | `pages/index.astro`: hero, featured, latest, categories, tools, comparisons, guides, newsletter |
| `/blog/`, `/blog/page/N/` | Article archive |
| `/blog/[slug]/` | Article page |
| `/category/[slug]/`, `/tag/[slug]/` | Taxonomy archives (paginated) |
| `/reviews/` | Roundups, comparisons and reviews |
| `/tools/`, `/tools/[slug]/` | AI tools directory with client-side filters, and tool pages |
| `/search/` | Static client-side search over `/search-index.json` (noindex) |
| `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/affiliate-disclosure/` | Static pages |
| `/rss.xml`, `/sitemap-index.xml`, `/404.html` | Feed, sitemaps, custom 404 |

### Key decisions

- **Static output, no adapter.** Everything is prerendered. Nothing needs a server, so hosting is free and fast.
- **Content collections with strict schemas.** Bad frontmatter fails the build. Drafts and future-dated posts are filtered in one place (`utils/content.ts`) and so never reach archives, RSS, search or sitemaps.
- **Honest by construction.** Schemas forbid affiliate URLs without a disclosure flag; tool listings show "unverified" unless checked within 180 days; `<VerifyNote>` visibly marks claims awaiting a source; structured data never includes ratings.
- **Third parties are opt-in.** GA4 and AdSense are absent from the HTML unless configured, and then load only after consent.
- **Minimal JavaScript.** No framework runtime and no hydration. A few small inline/bundled scripts handle theme, menu, search, filters and consent.
- **Self-hosted fonts** (Petrona, Schibsted Grotesk, both OFL) via Astro's fonts API, with metric-matched fallbacks to avoid layout shift.

## Guides

- [Content authoring](docs/content-authoring.md): add articles, tools, categories and authors
- [Affiliate links](docs/affiliates.md)
- [AdSense](docs/adsense.md)
- [Analytics, newsletter, contact form and consent](docs/analytics-forms-and-consent.md)
- [Deployment to Cloudflare, custom domain DNS and Search Console](docs/deployment.md)
- [Daily automated articles](docs/daily-articles.md): a Cloudflare Worker has Claude write one article a day and commits it; Cloudflare Workers Builds checks and publishes it
- [Testing report](docs/testing-report.md)

## Before launch: owner checklist

Run `npm run audit`. As of this commit it reports:

1. **Legal facts** in `src/config/site.ts → legal`: `contactEmail` (info@ailico.top) and `governingLaw` (Bangladesh) are set; `entityName` is still empty. The legal pages show a visible owner notice until it is filled in. Have the legal pages reviewed by a qualified person for your jurisdiction.
2. **21 `<VerifyNote>` markers** in articles. Check each claim against the source named in the note, edit the sentence if needed, and then remove the wrapper.
3. **Tool listings** are marked `verified` with `lastVerified: 2026-12-14`. Before launch, a person should confirm each listing against the vendor's site, because the schema defines "verified" as checked by a human.
4. **Social profiles** in `site.ts → socialLinks` are empty, so none are shown. Add them only once the accounts exist.
5. Integrations (GA4, AdSense, newsletter, contact form) are off until configured.

## Known limitations

- **Contact and newsletter forms need an external provider.** There is no backend. Without configuration the contact page shows an email address, and the newsletter block links to RSS.
- **The consent banner is a simple gate, not a Google-certified CMP.** AdSense requires a certified CMP for visitors in the EEA, UK and Switzerland. See `docs/adsense.md`.
- **Search is client-side.** The whole index (~tens of KB) loads on the search page. That is fine for hundreds of articles; consider Pagefind beyond a few thousand.
- **OG images use system fonts** (Georgia / Segoe UI or the build host's equivalents), so they can render slightly differently on Linux build machines.
- **Tool prices are deliberately not stated.** Only pricing models and free-plan presence are listed.
- **No comments, accounts or personalisation**, by design.

## Roadmap

- Fill in legal facts; resolve `VerifyNote` markers; human re-verification of tool listings
- Real author profiles (people, with truthful bios) alongside the editorial desk
- Newsletter provider and contact form provider (e.g. Buttondown and Web3Forms, or a Cloudflare Worker)
- Hands-on reviews once tools have actually been tested, with methodology pages
- Raster cover photography or screenshots with proper licensing
- Pagefind or a similar index once the archive is large
- Lighthouse CI and a link checker in a GitHub Action
- Certified CMP before enabling AdSense for EEA/UK traffic
