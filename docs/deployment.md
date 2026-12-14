# Deployment: Cloudflare, GitHub and custom domain

The site is a static build (`dist/`) and needs no adapter, server runtime or paid plan.

> **Note on Cloudflare products (checked December 2026):** Cloudflare's docs now recommend **Workers with static assets** for new static sites, with new features focused there. **Cloudflare Pages continues to work** and needs zero configuration for this project. Both are free for this use and both support GitHub integration, preview URLs, custom domains and HTTPS. Path A (Pages) is the simplest; path B (Workers) uses the included `wrangler.jsonc`. Check Cloudflare's current docs if a screen below looks different.
> - https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/
> - https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/

## 1. Put the code on GitHub

The project is not yet a Git repository.

```bash
git init
git add .
git commit -m "Initial Ailico site"
git branch -M main
# Create an empty repository on github.com first (no README), then:
git remote add origin https://github.com/<you>/ailico.git
git push -u origin main
```

`.gitignore` already excludes `node_modules/`, `dist/`, `.astro/` and `.env*` (except `.env.example`). Generated images in `public/images/og/` and `public/favicon/` are committed; they are also regenerated on every build.

## 2A. Cloudflare Pages (recommended for simplicity)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → choose the repository.
2. Build settings:
   - Framework preset: **Astro** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: *(blank)*
3. Environment variables (optional, all `PUBLIC_*`): see `.env.example`. Leave them empty to keep integrations off. Add them separately for **Production** and **Preview** if you want, for example, ads only in production.
4. **Save and Deploy.** Node is picked up from `.node-version` (22.23.4). Pages serves `404.html` for unknown paths and applies `public/_headers` automatically.

**Preview deployments:** every push to a non-production branch, and every pull request, gets its own `*.pages.dev` preview URL. Preview URLs are not indexed: Pages adds `X-Robots-Tag: noindex` to preview deployments.

## 2B. Cloudflare Workers with static assets (alternative)

1. Dashboard → **Workers & Pages** → **Create** → **Import a repository** → choose the repository.
2. Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Wrangler reads `wrangler.jsonc`, which serves `./dist`, returns `404.html` for unknown paths and forces trailing slashes to match the site's URLs.
3. Non-production branch builds get preview URLs when "preview URLs" are enabled in the Worker's settings.

## 3. Custom domain (ailico.top)

### If the domain's DNS is on Cloudflare (recommended)

1. Add `ailico.top` to Cloudflare (Add a site → Free plan) and, at your registrar, replace the nameservers with the two Cloudflare gives you. Propagation can take up to 24–48 hours.
2. **Pages:** project → **Custom domains** → **Set up a custom domain** → `ailico.top`. Repeat for `www.ailico.top`. Cloudflare creates the DNS records and the TLS certificate.
   **Workers:** Worker → **Settings → Domains & Routes → Add → Custom domain** → `ailico.top` (and `www.ailico.top`).
3. **Redirect `www` to the apex**, so there is one canonical host: Rules → **Redirect Rules** → create a rule: *if Hostname equals `www.ailico.top`* → *Dynamic redirect* to `concat("https://ailico.top", http.request.uri.path)`, status **301**, preserve query string.
4. SSL/TLS → Edge Certificates: enable **Always Use HTTPS**. Optionally enable HSTS once everything works on HTTPS.

### If DNS stays at another provider (Pages only)

Pages can attach a domain whose DNS is elsewhere: add the custom domain in Pages, then create the `CNAME` record it shows (e.g. `www` → `<project>.pages.dev`) at your DNS provider. An apex domain (`ailico.top` itself) usually needs Cloudflare DNS, or a provider that supports CNAME flattening/ALIAS records. Workers custom domains require the zone to be on Cloudflare.

### Check

```bash
curl -I https://ailico.top/            # 200, served over HTTPS
curl -I https://www.ailico.top/about/  # 301 → https://ailico.top/about/
curl -I https://ailico.top/nope/       # 404 with the custom page
```

Canonical URLs, sitemap and RSS all use `https://ailico.top` (set in `src/config/site.ts → SITE_URL`). If you ever change domain, change it there.

## 4. After the first deploy

- Search Console verification and sitemap submission: see [analytics-forms-and-consent.md](analytics-forms-and-consent.md#google-search-console-no-code-needed).
- Run Lighthouse against the live URL; Cloudflare's edge timings will differ from local results.
- Run `npm run links` periodically to catch outbound links that have moved.

## Release routine

```bash
npm run ci        # check + test + build + verify
npm run audit     # what still needs a human
git push          # Cloudflare builds and deploys automatically
```

Scheduled posts appear only after a rebuild on or after their date. Use a deploy hook (Pages: Settings → Builds → Deploy hooks) triggered by a scheduler if you publish ahead of time.
