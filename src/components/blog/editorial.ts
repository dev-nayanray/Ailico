/**
 * Editorial components for use inside .mdx articles.
 *
 * In an article:
 *   import { Callout, ComparisonTable, ProsCons, ToolLink, VerifyNote } from '../../components/blog/editorial.ts';
 *
 * Adding a component here makes it available to authors without touching any page.
 */
export { default as AdSlot } from '../monetization/AdSlot.astro';
export { default as AffiliateLink } from '../monetization/AffiliateLink.astro';
export { default as Callout } from './Callout.astro';
export { default as ComparisonTable } from './ComparisonTable.astro';
export { default as CtaButton } from '../monetization/CtaButton.astro';
export { default as ProductCard } from '../monetization/ProductCard.astro';
export { default as ProsCons } from './ProsCons.astro';
export { default as ToolLink } from '../tools/ToolLink.astro';
export { default as VerifyNote } from './VerifyNote.astro';
