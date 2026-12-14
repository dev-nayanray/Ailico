/**
 * Date formatting. Pure functions only.
 */

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
	year: 'numeric',
	month: 'short',
	day: 'numeric',
	timeZone: 'UTC',
});

/** "Dec 14, 2026". Dates without a time are interpreted as UTC to avoid off-by-one days. */
export function formatDate(input: Date | string): string {
	const date = typeof input === 'string' ? new Date(input) : input;
	return DATE_FORMAT.format(date);
}

/** "2026-12-14", for schema.org, sitemaps and Atom. */
export function toIsoDate(input: Date | string): string {
	const date = typeof input === 'string' ? new Date(input) : input;
	return date.toISOString().slice(0, 10);
}

/** Full ISO timestamp for RSS and structured data. */
export function toIsoDateTime(input: Date | string): string {
	const date = typeof input === 'string' ? new Date(input) : input;
	return date.toISOString();
}

export function isValidDate(date: unknown): date is Date {
	return date instanceof Date && !Number.isNaN(date.getTime());
}
