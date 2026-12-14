/**
 * Affiliate link rules. Pure functions only.
 */
import { isSafeExternalUrl } from './url.ts';

export interface AffiliateConfig {
	readonly url?: string | undefined;
	readonly network?: string | undefined;
}

export function isAffiliate(affiliate: AffiliateConfig | null | undefined): boolean {
	return Boolean(affiliate?.url && isSafeExternalUrl(affiliate.url));
}

/**
 * Destination for an outbound link. Falls back to the plain URL whenever the
 * affiliate URL is missing or malformed, so a bad value can never break a link
 * or silently point somewhere unexpected.
 */
export function resolveOutboundUrl(website: string, affiliate?: AffiliateConfig | null): string {
	return isAffiliate(affiliate) && affiliate?.url ? affiliate.url : website;
}

/** `rel` for outbound links. Affiliate links are additionally marked `sponsored`. */
export function outboundRel(affiliate?: AffiliateConfig | null): string {
	return isAffiliate(affiliate) ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
}
