/// <reference types="astro/client" />

/**
 * Opt-in integrations. Every variable is optional and read at build time; none is
 * a secret (all of them end up in public HTML by design). Copy .env.example to
 * .env and fill in real values only once the related account exists.
 */
interface ImportMetaEnv {
	readonly PUBLIC_GA4_MEASUREMENT_ID?: string;
	readonly PUBLIC_ADSENSE_PUBLISHER_ID?: string;
	readonly PUBLIC_ADSENSE_SLOT_ARTICLE_TOP?: string;
	readonly PUBLIC_ADSENSE_SLOT_ARTICLE_MIDDLE?: string;
	readonly PUBLIC_ADSENSE_SLOT_ARTICLE_BOTTOM?: string;
	readonly PUBLIC_ADSENSE_SLOT_SIDEBAR?: string;
	readonly PUBLIC_NEWSLETTER_FORM_ACTION?: string;
	readonly PUBLIC_NEWSLETTER_PROVIDER_NAME?: string;
	readonly PUBLIC_NEWSLETTER_EMAIL_FIELD?: string;
	readonly PUBLIC_CONTACT_FORM_ACTION?: string;
	readonly PUBLIC_CONTACT_PROVIDER_NAME?: string;
	readonly PUBLIC_CONTACT_FORM_HIDDEN?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
