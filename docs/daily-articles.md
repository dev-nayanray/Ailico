# Daily automated articles

Every day at 06:17 UTC, a Cloudflare Worker has Claude write one article and commits it to GitHub. Cloudflare Workers Builds then checks, builds and publishes it to https://ailico.top. There is no human review step because the owner chose full automation. The safeguards below are what stand between a bad draft and the live site.

## How it works

```
Cloudflare Worker "ailico-daily-article" (cron 17 6 * * *)       automation-worker/
  ├─ reads categories, tools, articles and topics.json from GitHub (GraphQL)
  ├─ takes the next topic from scripts/automation/topics.json
  ├─ asks Claude (claude-opus-5-5) for the article as structured JSON
  ├─ validates it (scripts/automation/article-rules.mjs); on failure sends the
  │  problems back to Claude and retries, up to 3 attempts
  └─ commits the .mdx, its SVG cover and the shortened topic queue to main
Cloudflare Workers Builds (on every push to main), Worker "ailico"
  ├─ npm ci · npm run ci   (astro check · unit tests · build · dist verification)
  └─ npx wrangler deploy → ailico.top
```

- **Before any commit:** if generation or validation fails, nothing is committed and the topic stays at the top of the queue. The error shows in the Worker's logs, and the next day's run tries again.
- **After a commit:** if the commit passes validation but then fails the build or verification, the commit stays in `main`, the deploy does not run, and **the live site stays as it was**. Cloudflare shows the failed build. Fix or delete the article, and the next push redeploys.

The logic is shared with the local script `scripts/automation/generate-daily-article.mjs` through `scripts/automation/article-writer.mjs`.

## Safeguards on every article

- **Structured output:** the response must match a JSON schema (title, description, category, kind, tags, verdict, body).
- **Editorial rules.** An article is rejected automatically if it contains:
  - prices or money amounts;
  - claims of testing or first-hand experience;
  - percentages or statistics outside a visible "Needs verification" note;
  - "according to a study/survey";
  - testimonials;
  - affiliate links.
- **Site integrity:**
  - the category must exist;
  - tool components may only use tools in the directory;
  - internal links must point to pages that exist, and external links must be https;
  - the slug must be new;
  - the length must be 900–3,200 words, with at least 4 sections;
  - only the allowed MDX components may appear, and no characters that break MDX.
- **Build gate:** the site is deployed only if `astro check`, the unit tests, the strict content schema, the production build and `npm run verify` all pass.
- **Disclosure:** every generated article ends with a visible note that it was written with AI help and published automatically. Its `editorNotes` entry says it was not reviewed by a person.
- **One article a day:** the Worker skips a run if an article generated that day already exists.

The validator reduces risk but cannot guarantee factual accuracy. Read new articles when you can, and edit or unpublish anything wrong (set `draft: true` and push).

## One-time setup

The Worker is already deployed, with its daily schedule. It needs two secrets and the build connection.

1. **Anthropic API key.** Create one at https://platform.claude.com (Settings → API keys) and add billing.
2. **GitHub token.** Go to GitHub → Settings → Developer settings → Fine-grained personal access tokens → **Generate new token**:
   - Repository access: *Only select repositories* → `dev-nayanray/Ailico`.
   - Permissions: **Contents: Read and write**.
   - Expiry: your choice. When it expires, generate a new one and repeat step 3.
3. **Add both as Worker secrets.** In Cloudflare → Workers & Pages → **ailico-daily-article** → Settings → Variables and Secrets → **Add**, type *Secret*:
   - `ANTHROPIC_API_KEY`
   - `GITHUB_TOKEN`
   - optionally `RUN_TOKEN` (any long random string) to enable manual runs.

   Alternatively, from this folder: `npx wrangler secret put ANTHROPIC_API_KEY -c automation-worker/wrangler.jsonc`, and the same for the others.
4. **Connect the site to Git.** In Cloudflare → Workers & Pages → **ailico** → Settings → Build → **Connect** → GitHub → `dev-nayanray/Ailico`:
   - Branch: `main`
   - Build command: `npm run ci`
   - Deploy command: `npx wrangler deploy`
   - Root directory: `/` (leave empty)
   - Build variable: `NODE_VERSION` = `22.23.4`

   After this, any push to `main` (yours or the Worker's) publishes the site.

Never paste these keys into code, issues or chat. They belong only in Cloudflare secrets.

## Cost

Each article is one request (plus up to two fix-up requests) to Claude Opus 5.5, at $4 / $20 per million input/output tokens.

- A typical run uses roughly 10–15k input and 8–15k output tokens (thinking included).
- That is **about $0.20–0.40 per article, or roughly $6–12 a month**.
- Every run logs its exact token usage and cost estimate (Worker → Logs). Check the first few runs.
- Set a monthly spend limit in the Claude Console to cap it.

**Cloudflare plan:**
- The Worker spends most of its time waiting for Claude, which is not CPU time.
- If the logs show "Exceeded CPU time limit" on the Free plan, upgrade to Workers Paid.
- Workers Builds include a free monthly allowance of build minutes; one build takes about 2–4 minutes.

## Day-to-day control

| Task | How |
| --- | --- |
| Change upcoming topics | Edit `scripts/automation/topics.json` (the first entry goes next) and push. |
| See what happened | Cloudflare → ailico-daily-article → Logs; ailico → Deployments for builds. |
| Write an article now | With `RUN_TOKEN` set: `curl -X POST -H "Authorization: Bearer <RUN_TOKEN>" https://ailico-daily-article.nayan-ray.workers.dev/run` |
| Preview without publishing | The same request to `/run?dry=1`, or locally `ANTHROPIC_API_KEY=… npm run article:dry-run`. |
| Pause publishing | Cloudflare → ailico-daily-article → Settings → Trigger events → delete the cron trigger (or remove `triggers` in `automation-worker/wrangler.jsonc` and redeploy). |
| Change the time | Edit `crons` in `automation-worker/wrangler.jsonc` (UTC), then `npx wrangler deploy -c automation-worker/wrangler.jsonc`. |
| Unpublish an article | Set `draft: true` in its file and push. |
| Use a cheaper model | Change `ARTICLE_MODEL` in `automation-worker/wrangler.jsonc` (for example `claude-sonnet-5-5`) and redeploy the Worker. |
| Update the Worker after changing the rules | `npx wrangler deploy -c automation-worker/wrangler.jsonc` |

The GitHub Actions workflows in `.github/workflows/` are kept as manual backups only, with no schedule.

## Search and AdSense

Google's spam policies target "scaled content abuse": many pages generated mainly to rank, whatever tool produced them. AdSense also reviews content quality. To keep the site on the right side of both:

- Keep the topic queue focused on genuinely useful questions for your audience.
- Review and improve articles regularly, especially your best performers in Search Console.
- If Search Console shows many pages "Crawled – currently not indexed", slow down (e.g. every 2–3 days: change the cron to `17 6 */2 * *`).
