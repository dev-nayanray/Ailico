# Daily automated articles

Every day at 06:17 UTC, GitHub Actions writes one article with Claude, checks it, and publishes it to https://ailico.top. No human review step: the owner chose full automation. The safeguards below are what stand between a bad draft and the live site.

## How it works

```
GitHub Actions (daily schedule)
  └─ scripts/automation/generate-daily-article.mjs
       ├─ takes the next topic from scripts/automation/topics.json
       ├─ asks Claude (claude-opus-5-5) for the article as structured JSON
       ├─ validates it (scripts/automation/article-rules.mjs); on failure sends the
       │  problems back to Claude and retries, up to 3 attempts
       └─ writes src/content/blog/<slug>.mdx and an SVG cover
  ├─ npm run check · npm test · npm run build · npm run verify
  ├─ git commit + push (article, cover, OG image, updated topic queue)
  └─ wrangler deploy → Cloudflare Worker "ailico" → ailico.top
```

If **any** step fails, nothing is committed or deployed, the topic stays at the top of the queue, and GitHub emails you about the failed run. The next day's run tries again.

## Safeguards on every article

- **Structured output:** the response must match a JSON schema (title, description, category, kind, tags, verdict, body).
- **Editorial rules**, rejected automatically if broken: no prices or money amounts; no claims of testing or first-hand experience; no percentages or statistics outside a visible "Needs verification" note; no "according to a study/survey"; no testimonials; no affiliate links.
- **Site integrity:** the category must exist; tool components may only use tools in the directory; internal links must point to pages that exist; external links must be https; the slug must be new; length is 900–3,200 words; at least 4 sections; only allowed MDX components; no characters that break MDX.
- **Full build gate:** the article must pass `astro check`, the strict content schema, the production build and `npm run verify` (links, headings, canonicals, sitemap, RSS…).
- **Disclosure:** every generated article ends with a visible note that it was written with AI help and published automatically, and carries an `editorNotes` entry saying it was not reviewed by a person.

The validator reduces risk but cannot guarantee factual accuracy. Read new articles when you can, and edit or unpublish anything wrong (set `draft: true` and push).

## One-time setup

1. **Anthropic API key**: create one at https://platform.claude.com (Settings → API keys) and add billing. In GitHub: repository → Settings → Secrets and variables → Actions → **New repository secret** → `ANTHROPIC_API_KEY`.
2. **Cloudflare API token**: Cloudflare dashboard → My Profile → API Tokens → **Create Token** → template **Edit Cloudflare Workers** → Account: your account; Zone: `ailico.top` → Create. Save it as the secret `CLOUDFLARE_API_TOKEN`.
3. **Cloudflare account ID**: add the secret `CLOUDFLARE_ACCOUNT_ID` = `5fcc3a31d1d2a7241a95099f96236dec`.
4. In GitHub → **Actions**, enable workflows if asked, open **Daily article** → **Run workflow** to test it once.

Never paste these keys into code, issues or chat. They belong only in GitHub secrets.

## Cost

Each article is one request (plus up to two fix-up requests) to Claude Opus 5.5 at $4 / $20 per million input/output tokens. A typical run uses roughly 10–15k input and 8–15k output tokens (thinking included), which comes to **about $0.20–0.40 per article, roughly $6–12 a month**. Every run prints its exact token usage and cost estimate in the workflow log; check the first few runs. Set a monthly spend limit in the Claude Console to cap it.

GitHub Actions minutes for a private repository: each run takes about 3–5 minutes, well within the free allowance.

## Day-to-day control

| Task | How |
| --- | --- |
| Change upcoming topics | Edit `scripts/automation/topics.json` (first entry goes next) and push. |
| Write an article now | GitHub → Actions → Daily article → Run workflow. |
| Pause publishing | GitHub → Actions → Daily article → ⋯ → Disable workflow. |
| Change the time | Edit the `cron` line in `.github/workflows/daily-article.yml` (UTC). |
| Unpublish an article | Set `draft: true` in its file and push (the Deploy workflow republishes). |
| Use a cheaper model | Add an Actions variable/secret and set `ARTICLE_MODEL` (e.g. `claude-sonnet-5-5`) in the workflow env. |
| Preview locally without publishing | `ANTHROPIC_API_KEY=… npm run article:dry-run` |

## Search and AdSense

Google's spam policies target "scaled content abuse": many pages generated mainly to rank, whatever tool produced them. AdSense also reviews content quality. To keep the site on the right side of both:

- Keep the topic queue focused on genuinely useful questions for your audience.
- Review and improve articles regularly, especially your best performers in Search Console.
- If Search Console shows many pages "Crawled – currently not indexed", slow down (e.g. every 2–3 days: change the cron to `17 6 */2 * *`).
