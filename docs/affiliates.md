# Affiliate configuration guide

Ailico ships with **no affiliate relationships**. Every outbound link currently goes to the vendor's official website. Add affiliate links only after you have joined a real programme and received your own tracking URL.

## Rules the code enforces

- An affiliate URL must be an absolute `https://` URL without embedded credentials. Anything else is ignored and the official website is used instead.
- Affiliate links get `rel="sponsored noopener noreferrer"` and a visible **"Affiliate link"** tag next to the link.
- A tool's `affiliate` field and `"disclosure": "affiliate"` must be set together, or the build fails.
- An affiliate URL is used **only where an author opts in** (`affiliate` prop), never silently everywhere.
- Structured data never includes prices, ratings or reviews.

## 1. Add the affiliate URL to a tool

In `src/content/tools/<tool>.json`:

```json
"affiliate": {
	"url": "https://partner.example.com/?ref=YOUR-REAL-ID",
	"network": "Impact"
},
"disclosure": "affiliate",
```

The tool page and directory card then show a disclosure notice. Their "Visit website" buttons use the affiliate URL.

## 2. Use it in articles

```mdx
<ProductCard slug="example-tool" affiliate />
<ToolLink slug="example-tool" affiliate>Example Tool</ToolLink>
```

Without `affiliate`, the same components link to the official website.

For products that are not in the tools directory:

```mdx
<AffiliateLink href="https://vendor.example/" affiliateUrl="https://partner.example/?ref=ID">Vendor</AffiliateLink>
<CtaButton href="https://vendor.example/" affiliateUrl="https://partner.example/?ref=ID">Try Vendor</CtaButton>
```

## 3. Turn on the article disclosure

Set `affiliateDisclosure: true` in the article frontmatter. A banner appears at the top of the article and a short note at the end, both linking to `/affiliate-disclosure/`.

## 4. Review the Affiliate Disclosure page

`src/pages/affiliate-disclosure.astro` explains the policy in general terms. Once you join programmes, make sure it accurately reflects them. Some programmes, such as Amazon Associates, require specific wording.

## Checklist before publishing affiliate content

- [ ] You have an approved account with the programme and the URL is yours.
- [ ] The programme allows the way you promote it (some ban use in paid ads or email).
- [ ] `affiliateDisclosure: true` is set on every article that uses affiliate links.
- [ ] Editorial judgement is unchanged: you would recommend the product without the commission.
- [ ] No prices, discounts or "exclusive deals" unless verified and dated.
- [ ] `npm run audit` lists the tools with affiliate URLs; confirm each one.

Regulators such as the US FTC and the UK ASA/CMA expect clear, prominent disclosure close to the link. The visible link tag plus the article banner is designed for that, but you are responsible for compliance in your markets.
