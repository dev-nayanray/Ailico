# Content authoring guide

Everything on the site is driven by files in `src/content/`. Adding an article, tool, category or author **never requires editing a component or page**. The homepage, archives, search, RSS, sitemap and related-article links all update automatically.

The build validates every file against the schemas in `src/content.config.ts`. A mistake fails the build with a message naming the file and field, so nothing malformed is published.

## Add an article

1. Create `src/content/blog/your-article-slug.mdx` (or `.md` if you don't need components). The file name becomes the URL: `/blog/your-article-slug/`.
2. Add a cover image to `src/assets/covers/` (SVG, PNG, JPG or WebP; raster images are converted to AVIF/WebP automatically). Use a 16:9 image, ideally 1600×900.
3. Start with this frontmatter:

```mdx
---
title: How to Do the Thing Properly            # 10–110 chars; aim for ≤ 60
description: One or two sentences for search results and cards, 60–180 characters long.
category: ai-tools          # file name in src/content/categories/
author: ailico-editorial    # file name in src/content/authors/
kind: guide                 # guide | roundup | comparison | review
publishedAt: 2026-12-20
# updatedAt: 2027-01-15     # optional, shows "Updated" and sets dateModified
cover: ../../assets/covers/your-article-slug.svg
coverAlt: Describe what the image shows, for screen-reader users
tags: [ai-tools, productivity]   # 1–8 lowercase-hyphenated slugs
featured: false             # true puts it in the homepage hero (newest featured wins)
draft: true                 # keep true until ready; drafts never ship
affiliateDisclosure: false  # true if the article contains affiliate links
# verdict:                  # required when kind: review; shown for roundup/comparison too
#   summary: …
#   pros: [ … ]
#   cons: [ … ]
editorNotes:                # never rendered; for you and other editors
  - Check pricing claims before publishing.
---
import { Callout, ComparisonTable, ProductCard, ProsCons, ToolLink, VerifyNote } from '../../components/blog/editorial.ts';

Intro paragraph…

## First section
```

4. Run `npm run dev`. Drafts are visible locally with a "Draft preview" label.
5. When ready, set `draft: false`, run `npm run build && npm run verify`, and commit. The Open Graph image is generated automatically during the build.

**Scheduling:** a post with a future `publishedAt` is hidden in production until a build runs on or after that date. Static sites only change when rebuilt, so trigger a deploy on the day (or use a scheduled Cloudflare deploy hook).

### Headings and table of contents

Use `##` for sections and `###` for sub-sections. Never use `#`: the page title is the only `<h1>`. The table of contents is built from `##` and `###` headings automatically and is hidden when an article has too few headings.

### Editorial components (MDX only)

| Component | Use |
| --- | --- |
| `<Callout variant="note\|tip\|warning" title="…">…</Callout>` | Asides, tips and caveats. |
| `<ComparisonTable caption="…" columns={[…]} rows={[{ label, values: […] }]} />` | Accessible comparison table with caption, header scopes and horizontal scrolling on mobile. Plain Markdown tables also work. |
| `<ProsCons title="…" pros={[…]} cons={[…]} />` | Pros and cons, labelled in text and icon, not colour alone. |
| `<ProductCard slug="chatgpt" label="…" note="…" />` | Product card driven by the tool's directory entry. Add `affiliate` to use its affiliate URL. |
| `<ToolLink slug="chatgpt">ChatGPT</ToolLink>` | Inline outbound link to a tool. Add `toListing` to link to Ailico's tool page instead. |
| `<VerifyNote note="what to check">claim</VerifyNote>` | Visibly marks a claim that still needs a source. `npm run audit` lists them all. Remove it once verified. |
| `<AffiliateLink href="…" affiliateUrl="…">text</AffiliateLink>` | Outbound link to anything not in the tools directory. |
| `<CtaButton href="…">Label</CtaButton>` | Call-to-action button. |
| `<AdSlot placement="articleMiddle" />` | Optional mid-article ad. Renders nothing unless AdSense is configured. |

To make a new component available to authors, export it from `src/components/blog/editorial.ts`.

### Editorial standards (non-negotiable)

- Don't claim hands-on testing unless it happened. Say "based on public product information" otherwise.
- Don't state prices, limits or statistics without a primary source and the date checked. Prefer describing the pricing model.
- Don't invent quotes, testimonials, ratings, screenshots or citations.
- Wrap anything uncertain in `<VerifyNote>` until it is confirmed.
- Set `updatedAt` when you materially change an article.

## Add a tool to the directory

Create `src/content/tools/tool-name.json`. The file name is the URL: `/tools/tool-name/`.

```json
{
	"name": "Example AI",
	"tagline": "One line, 20–90 characters, saying what it does.",
	"description": "80–400 characters. Factual description from the vendor's public material.",
	"category": "ai-writing",
	"website": "https://example.com/",
	"vendor": "Example Inc.",
	"pricing": {
		"model": "freemium",
		"freePlan": true,
		"summary": "Plain-language description of the plan structure. No prices unless verified today."
	},
	"features": ["At least two features", "From the vendor's own documentation"],
	"useCases": ["Drafting blog posts"],
	"platforms": ["web", "macos"],
	"disclosure": "none",
	"verifiedStatus": "unverified",
	"editorialNotes": "80–600 characters on why it is listed and who it suits. No claims of testing unless true.",
	"alternatives": ["chatgpt", "claude"]
}
```

- `category`: `ai-assistants`, `ai-writing`, `ai-image-design`, `ai-video-audio`, `automation`, `developer-tools` (defined in `src/config/taxonomies.ts`).
- `pricing.model`: `free`, `freemium`, `paid`, `free-trial`, `usage-based`.
- `platforms`: `web`, `windows`, `macos`, `linux`, `ios`, `android`, `browser-extension`.
- **Verification:** after a person checks the listing against the vendor's site, set `"verifiedStatus": "verified"`, `"lastVerified": "YYYY-MM-DD"` and a short `verificationNotes`. Listings show as unverified to readers again 180 days later.
- **Affiliate:** see [affiliates.md](affiliates.md). The schema rejects an affiliate URL unless `disclosure` is `"affiliate"`, and vice versa.
- Optional `logo`: a path to an image in `src/assets/`, e.g. `"../../assets/logos/example.svg"`. Only use logos you are permitted to display.

## Add a category

`src/content/categories/slug.json`:

```json
{ "name": "Productivity", "description": "30–220 characters shown on the category page.", "order": 70 }
```

The category page appears at `/category/slug/` once at least one published article uses it.

## Add an author

`src/content/authors/slug.json`:

```json
{
	"name": "Jane Doe",
	"type": "Person",
	"role": "Contributing editor",
	"bio": "A short, truthful bio. No invented credentials or years of experience.",
	"url": "https://janedoe.example/"
}
```

## Tags

Tags are free-form slugs in each article. Labels are generated automatically (`ai-writing` → "AI Writing"). Fix brand capitalisation (e.g. `chatgpt` → "ChatGPT") in `KNOWN_LABELS` in `src/utils/text.ts`.

## Promotion checklist for each new article

- Link to it from 2–3 related existing articles (internal links).
- Make sure its category and tags overlap with related content; "Related articles" uses them.
- Share it manually on your social profiles. Nothing is auto-posted.
- After a few weeks, check Search Console for the queries it attracts, and update it.
