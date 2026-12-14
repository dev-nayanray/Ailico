# Analytics, newsletter, contact form and consent

All four features are **off until configured**. With nothing configured the site sets no cookies, uses no third-party scripts, and shows no consent banner.

Variables are read **at build time**. Set them in `.env` locally (copy `.env.example`) or in Cloudflare under the project's build variables, then redeploy. All are `PUBLIC_*` and end up in the page HTML, so **never put a secret key in them**.

## Google Analytics 4

1. Create a GA4 property and a Web data stream for `https://ailico.top` at [analytics.google.com](https://analytics.google.com/).
2. Copy the measurement ID (`G-…`) and set `PUBLIC_GA4_MEASUREMENT_ID=G-XXXXXXXXXX`.
3. Redeploy.

Behaviour:

- A consent banner appears. GA loads **only after "Accept"**. "Decline" loads nothing. The choice is stored in `localStorage` (`ailico:consent`) and can be changed from the footer ("Privacy preferences").
- One `gtag('config')` per page load. The site is a multi-page static site (no client router), so each navigation is one page view with no duplicates. Don't also add GA through Cloudflare Zaraz or a tag manager, or page views will be counted twice.
- Consider enabling IP/data-retention settings that suit your privacy policy in GA's admin.

Update the Privacy Policy (`src/pages/privacy-policy.astro`) to reflect what you actually collect. It already describes analytics conditionally.

## Google Search Console (no code needed)

1. Go to [search.google.com/search-console](https://search.google.com/search-console) → Add property → **Domain** → `ailico.top`.
2. Add the TXT record it gives you in Cloudflare DNS (DNS → Records → Add → TXT, name `@`). Domain verification covers http/https and all subdomains.
3. Once verified: Sitemaps → submit `https://ailico.top/sitemap-index.xml`.
4. Optionally do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters), which can import from Search Console.

Search Console is not connected until you complete these steps.

## Newsletter

Use any provider with a public HTML form endpoint (for example Buttondown, MailerLite, Brevo or Mailchimp).

```
PUBLIC_NEWSLETTER_FORM_ACTION=https://provider.example/subscribe/your-list
PUBLIC_NEWSLETTER_PROVIDER_NAME=Buttondown
PUBLIC_NEWSLETTER_EMAIL_FIELD=email      # the provider's email field name
```

Without it, the newsletter block offers the RSS feed instead of a form. Use double opt-in at the provider, and name the provider in the Privacy Policy.

## Contact form

There is no backend, so the form posts to an external processor. Options:

- **Form services** with a public access key, e.g. Web3Forms, Formspree or Basin:
  ```
  PUBLIC_CONTACT_FORM_ACTION=https://api.web3forms.com/submit
  PUBLIC_CONTACT_PROVIDER_NAME=Web3Forms
  PUBLIC_CONTACT_FORM_HIDDEN={"access_key":"your-public-access-key"}
  ```
  Only use keys the provider documents as safe to publish.
- **Cloudflare Pages Function or Worker** that validates the input, checks a Turnstile token, and sends email through a transactional provider. This keeps data on your own account, but it adds a server-side component that this repository does not currently include.

Without a form endpoint, the contact page shows `legal.contactEmail` from `src/config/site.ts`. If that is empty too, it shows a visible owner notice. **Set at least one before launch.**

The form includes a honeypot field. It sends only what the visitor types: name, email and message.

## Consent banner: scope and limits

`src/components/monetization/ConsentGate.astro` + `src/scripts/consent.js`:

- renders only when GA4 or AdSense is configured;
- loads nothing before a choice; remembers the choice; can be reopened from the footer;
- is keyboard accessible and not a modal (it doesn't block reading).

It is **not** an IAB TCF / Google-certified CMP. That is fine for analytics in many jurisdictions, but AdSense requires a certified CMP for EEA/UK/Swiss traffic (see [adsense.md](adsense.md)). Check the rules that apply to your audience.
