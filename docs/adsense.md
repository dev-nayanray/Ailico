# AdSense configuration guide

Ads are **off by default**. With no publisher ID configured, no AdSense script, container or placeholder appears anywhere in the HTML; `npm run verify` checks this.

## How it works

- `src/config/integrations.ts` reads `PUBLIC_ADSENSE_PUBLISHER_ID` and one slot ID per placement, validating their format. A malformed value is ignored with a build warning.
- `<AdSlot placement="…" />` renders only when **both** the publisher ID and that placement's slot ID are set.
- Each slot reserves its height (`min-height`) to prevent layout shift. The defaults are a starting point; adjust `RESERVED_HEIGHT` in `src/components/monetization/AdSlot.astro` once you know your units' real rendered sizes.
- The AdSense script loads only after the visitor accepts in the consent banner.

### Placements

| Placement | Env variable | Where | Default reserved height |
| --- | --- | --- | --- |
| `articleTop` | `PUBLIC_ADSENSE_SLOT_ARTICLE_TOP` | After the table of contents, before the body | 120 px |
| `articleMiddle` | `PUBLIC_ADSENSE_SLOT_ARTICLE_MIDDLE` | Only where an author adds `<AdSlot placement="articleMiddle" />` in MDX | 250 px |
| `articleBottom` | `PUBLIC_ADSENSE_SLOT_ARTICLE_BOTTOM` | After prev/next navigation | 250 px |
| `sidebar` | `PUBLIC_ADSENSE_SLOT_SIDEBAR` | Desktop sidebar under the TOC (hidden below 64rem) | 600 px |

No ads appear on the homepage, archives, tools directory, legal pages or in navigation.

## Steps

1. **Apply first, enable later.** Apply at [adsense.google.com](https://adsense.google.com/) with the site live and with real content. Apply once the legal facts are filled in and the `VerifyNote` markers are resolved. AdSense may ask you to add a verification snippet or an `ads.txt` during review.
2. **ads.txt:** once approved, create `public/ads.txt` with the exact line AdSense gives you, for example:
   ```
   google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
   ```
   (Use your own ID. The line above is only a format example.)
3. **Create ad units** in AdSense (display units, responsive) and copy each unit's numeric slot ID.
4. **Configure** in Cloudflare (Settings → Variables and Secrets → *build* variables), or in `.env` locally:
   ```
   PUBLIC_ADSENSE_PUBLISHER_ID=ca-pub-XXXXXXXXXXXXXXXX
   PUBLIC_ADSENSE_SLOT_ARTICLE_TOP=1234567890
   ```
   Leave any placement empty to keep it off.
5. **Redeploy.** Variables are read at build time.
6. **Consent for EEA/UK/Swiss visitors.** Google requires a **Google-certified CMP** (one that implements IAB TCF) to serve ads to users in the EEA, UK and Switzerland. The built-in banner is a simple gate, not a certified CMP. Before enabling ads, either:
   - use Google's own "Privacy & messaging" CMP in AdSense, or
   - integrate another certified CMP, and adapt `src/scripts/consent.js` to load ads on its signal.
7. Update the Privacy Policy to describe advertising cookies accurately.

None of these values is a secret (they are published in HTML), but keep them in environment variables so ads can be switched off without a code change.
