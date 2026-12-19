/**
 * Third-party integrations, all opt-in through PUBLIC_* environment variables.
 *
 * Nothing here is active until a valid value is configured, and no value is ever
 * required for the site to build. Values are validated by pattern: a malformed ID
 * is ignored with a build-time warning instead of shipping a broken tag.
 * See .env.example for the variables and docs/ for the setup guides.
 */

type EnvKey =
	| 'PUBLIC_GA4_MEASUREMENT_ID'
	| 'PUBLIC_ADSENSE_PUBLISHER_ID'
	| 'PUBLIC_ADSENSE_SLOT_ARTICLE_TOP'
	| 'PUBLIC_ADSENSE_SLOT_ARTICLE_MIDDLE'
	| 'PUBLIC_ADSENSE_SLOT_ARTICLE_BOTTOM'
	| 'PUBLIC_ADSENSE_SLOT_SIDEBAR'
	| 'PUBLIC_NEWSLETTER_FORM_ACTION'
	| 'PUBLIC_NEWSLETTER_PROVIDER_NAME'
	| 'PUBLIC_NEWSLETTER_EMAIL_FIELD'
	| 'PUBLIC_CONTACT_FORM_ACTION'
	| 'PUBLIC_CONTACT_PROVIDER_NAME'
	| 'PUBLIC_CONTACT_FORM_HIDDEN';

/** Parses a JSON object from an environment variable. Returns {} when unset or malformed. */
function readJson(key: EnvKey): Record<string, string> {
	const value = read(key);
	if (!value) {
		return {};
	}
	try {
		const parsed: unknown = JSON.parse(value);
		if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
			return Object.fromEntries(
				Object.entries(parsed as Record<string, unknown>).filter(
					(entry): entry is [string, string] => typeof entry[1] === 'string',
				),
			);
		}
	} catch {
		// Reported below.
	}
	console.warn(`[ailico] ${key} was set but is not a JSON object of strings. It will be ignored.`);
	return {};
}

function read(key: EnvKey): string {
	const value = import.meta.env[key];
	return typeof value === 'string' ? value.trim() : '';
}

function readMatching(key: EnvKey, pattern: RegExp, expected: string): string {
	const value = read(key);
	if (!value) {
		return '';
	}
	if (pattern.test(value)) {
		return value;
	}
	console.warn(`[ailico] ${key} was set but does not look valid (expected ${expected}). It will be ignored.`);
	return '';
}

function readHttpsUrl(key: EnvKey): string {
	const value = read(key);
	if (!value) {
		return '';
	}
	let valid = false;
	try {
		const url = new URL(value);
		valid = url.protocol === 'https:' && url.hostname.length > 0;
	} catch {
		valid = false;
	}
	if (!valid) {
		console.warn(`[ailico] ${key} was set but is not an absolute https URL. It will be ignored.`);
		return '';
	}
	return value;
}

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,24}(?:-\d+)?$/;
const ADSENSE_PUBLISHER = /^ca-pub-\d{10,20}$/;
const ADSENSE_SLOT = /^\d{6,15}$/;

export const analytics = {
	/** Google Analytics 4 measurement ID, e.g. "G-XXXXXXXXXX". Empty disables analytics entirely. */
	measurementId: readMatching('PUBLIC_GA4_MEASUREMENT_ID', MEASUREMENT_ID, '"G-" followed by alphanumeric characters'),
} as const;

export const ads = {
	/** AdSense publisher ID, e.g. "ca-pub-1234567890123456". Empty disables every ad slot. */
	publisherId: readMatching('PUBLIC_ADSENSE_PUBLISHER_ID', ADSENSE_PUBLISHER, '"ca-pub-" followed by digits'),
	slots: {
		articleTop: readMatching('PUBLIC_ADSENSE_SLOT_ARTICLE_TOP', ADSENSE_SLOT, 'digits only'),
		articleMiddle: readMatching('PUBLIC_ADSENSE_SLOT_ARTICLE_MIDDLE', ADSENSE_SLOT, 'digits only'),
		articleBottom: readMatching('PUBLIC_ADSENSE_SLOT_ARTICLE_BOTTOM', ADSENSE_SLOT, 'digits only'),
		sidebar: readMatching('PUBLIC_ADSENSE_SLOT_SIDEBAR', ADSENSE_SLOT, 'digits only'),
	},
} as const;

export const newsletter = {
	/** Form endpoint of your email provider (e.g. Buttondown, Mailchimp, Brevo). */
	formAction: readHttpsUrl('PUBLIC_NEWSLETTER_FORM_ACTION'),
	/** Shown in the signup note, e.g. "Buttondown". */
	providerName: read('PUBLIC_NEWSLETTER_PROVIDER_NAME'),
	/** Name attribute of the email input. Providers differ: "email", "EMAIL", "email_address". */
	emailField: read('PUBLIC_NEWSLETTER_EMAIL_FIELD') || 'email',
} as const;

export const contactForm = {
	/** Form endpoint of your form provider (e.g. Web3Forms, Formspree, or your own Cloudflare Worker). */
	formAction: readHttpsUrl('PUBLIC_CONTACT_FORM_ACTION'),
	providerName: read('PUBLIC_CONTACT_PROVIDER_NAME'),
	/**
	 * Extra hidden inputs many providers need, as a JSON object, e.g.
	 * {"access_key":"…"}. These end up in public HTML, so never put a secret here.
	 */
	hiddenFields: readJson('PUBLIC_CONTACT_FORM_HIDDEN'),
} as const;

/**
 * Scripts the owner added by hand to the <head> of every page in
 * src/layouts/BaseLayout.astro. Unlike the env-driven integrations above, they
 * load on every page without waiting for the consent banner. The privacy and
 * cookie pages read this so they describe what the site really loads.
 */
export const ownerScripts = {
	/** AdSense client added to every page. */
	adsenseClient: 'ca-pub-1361973316661513',
	/** Google Tag Manager containers added to every page. */
	tagManagerIds: ['GTM-PNSJM4NG', 'GTM-KN8PWWVQ'],
} as const;

export type AdPlacement = keyof typeof ads.slots;

/**
 * True when Analytics or AdSense is configured, in which case nothing loads until
 * the visitor chooses in the consent banner (src/scripts/consent.js).
 */
export const consentRequired = Boolean(analytics.measurementId || ads.publisherId);

/** localStorage key for the visitor's choice: "granted" or "denied". */
export const CONSENT_STORAGE_KEY = 'ailico:consent';
