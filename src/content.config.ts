/**
 * Content Collections with strict schemas.
 *
 * Invalid frontmatter fails the build with a readable error, so nothing malformed
 * reaches production. Adding an article or a tool never requires a UI change.
 */
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ARTICLE_KINDS, PLATFORMS, PRICING_MODELS, TOOL_CATEGORY_SLUGS } from './config/taxonomies.ts';
import { isSafeExternalUrl, isValidSlug, slugify } from './utils/url.ts';

const httpsUrl = z
	.url({ message: 'Use a full URL, for example https://example.com/pricing' })
	.refine(isSafeExternalUrl, { message: 'Only absolute https URLs without embedded credentials are allowed' });

const slugField = z
	.string()
	.refine(isValidSlug, 'Use lowercase letters, digits and single hyphens (max 80 characters)');

const shortText = (min: number, max: number, label: string) =>
	z.string().trim().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be at most ${max} characters`);

/** Uses the frontmatter `slug` when given, otherwise the file name. */
const idFromSlugOrFile = ({ entry, data }: { entry: string; data: Record<string, unknown> }) => {
	const raw = data.slug;
	if (typeof raw === 'string' && raw.trim()) {
		return slugify(raw);
	}
	const fileName = entry.split(/[\\/]/).pop() ?? entry;
	return slugify(fileName.replace(/\.(md|mdx|json)$/i, ''));
};

const blog = defineCollection({
	loader: glob({
		pattern: ['**/*.md', '**/*.mdx'],
		base: './src/content/blog',
		generateId: idFromSlugOrFile,
	}),
	schema: ({ image }) =>
		z
			.strictObject({
				/** Used for the <h1> and the <title>. Aim for 60 characters or fewer. */
				title: shortText(10, 110, 'title'),
				/** Used for meta description, cards and previews. Aim for 140–160 characters. */
				description: shortText(60, 180, 'description'),
				slug: slugField.optional(),
				category: reference('categories'),
				author: reference('authors'),
				kind: z.enum(ARTICLE_KINDS).default('guide'),
				publishedAt: z.coerce.date(),
				updatedAt: z.coerce.date().optional(),
				cover: image(),
				coverAlt: z.string().max(180, 'coverAlt must be at most 180 characters').default(''),
				/** Tag slugs, e.g. "ai-writing" or "chatgpt". Labels are derived automatically. */
				tags: z.array(slugField).min(1, 'Add at least one tag').max(8, 'Use at most 8 tags'),
				featured: z.boolean().default(false),
				draft: z.boolean().default(false),
				/** True when the article contains affiliate links. Shows the disclosure banner. */
				affiliateDisclosure: z.boolean().default(false),
				/** Summary verdict with pros and cons. Required for reviews, optional elsewhere. */
				verdict: z
					.strictObject({
						summary: shortText(40, 400, 'verdict.summary'),
						pros: z.array(shortText(4, 140, 'Each pro')).min(1, 'Add at least one pro').max(6),
						cons: z.array(shortText(4, 140, 'Each con')).min(1, 'Add at least one con').max(6),
					})
					.optional(),
				/** Internal notes for editors. Never rendered or shipped to the client. */
				editorNotes: z.array(z.string().max(300)).default([]),
			})
			.superRefine((value, ctx) => {
				if (value.updatedAt && value.updatedAt < value.publishedAt) {
					ctx.addIssue({
						code: 'custom',
						path: ['updatedAt'],
						message: 'updatedAt cannot be earlier than publishedAt',
					});
				}
				if (value.kind === 'review' && !value.verdict) {
					ctx.addIssue({
						code: 'custom',
						path: ['verdict'],
						message: 'Review articles need a verdict with pros and cons',
					});
				}
			}),
});

const tools = defineCollection({
	loader: glob({ pattern: '*.json', base: './src/content/tools' }),
	schema: ({ image }) =>
		z
			.strictObject({
				name: shortText(1, 60, 'name'),
				tagline: shortText(20, 90, 'tagline'),
				description: shortText(80, 400, 'description'),
				category: z.enum(TOOL_CATEGORY_SLUGS),
				website: httpsUrl,
				vendor: z.string().trim().max(60).optional(),
				pricing: z
					.strictObject({
						model: z.enum(PRICING_MODELS),
						freePlan: z.boolean(),
						/** Plain-language note. Never include exact prices unless verified the same day. */
						summary: shortText(10, 180, 'pricing.summary'),
					})
					.describe('Describe the pricing model only. Do not invent prices.'),
				features: z.array(shortText(8, 90, 'Each feature')).min(2, 'Add at least 2 features').max(8),
				useCases: z.array(shortText(3, 40, 'Each use case')).min(1, 'Add at least 1 use case').max(6),
				platforms: z.array(z.enum(PLATFORMS)).min(1).default(['web']),
				/** Only set once a real, signed-up affiliate program exists. */
				affiliate: z
					.strictObject({
						url: httpsUrl,
						network: z.string().trim().max(40).optional(),
					})
					.optional(),
				disclosure: z.enum(['none', 'affiliate']).default('none'),
				/**
				 * "verified" means a human checked the listing against the official site on
				 * lastVerified. Anything else is shown to readers as unverified.
				 */
				verifiedStatus: z.enum(['verified', 'unverified']).default('unverified'),
				lastVerified: z.coerce.date().optional(),
				verificationNotes: z.string().trim().max(240).optional(),
				/** Why the tool is listed. Write it without claiming hands-on testing unless it happened. */
				editorialNotes: shortText(80, 600, 'editorialNotes'),
				logo: image().optional(),
				alternatives: z.array(reference('tools')).max(4, 'List at most 4 alternatives').default([]),
			})
			.superRefine((value, ctx) => {
				const hasAffiliateUrl = value.affiliate !== undefined;
				if (hasAffiliateUrl !== (value.disclosure === 'affiliate')) {
					ctx.addIssue({
						code: 'custom',
						path: ['disclosure'],
						message:
							'disclosure must be "affiliate" exactly when an affiliate URL is set, and "none" otherwise',
					});
				}
				if (value.verifiedStatus === 'verified' && !value.lastVerified) {
					ctx.addIssue({
						code: 'custom',
						path: ['lastVerified'],
						message: 'A verified listing needs lastVerified set to the date it was checked',
					});
				}
			}),
});

const authors = defineCollection({
	loader: glob({ pattern: '*.json', base: './src/content/authors' }),
	schema: ({ image }) =>
		z.strictObject({
			name: shortText(2, 60, 'name'),
			/** "Person" for a real individual, "Organization" for a team or desk byline. */
			type: z.enum(['Person', 'Organization']).default('Person'),
			role: z.string().trim().max(60).optional(),
			/** Short, truthful bio. Do not invent credentials or years of experience. */
			bio: shortText(20, 300, 'bio'),
			url: httpsUrl.optional(),
			avatar: image().optional(),
		}),
});

const categories = defineCollection({
	loader: glob({ pattern: '*.json', base: './src/content/categories' }),
	schema: z
		.strictObject({
			name: shortText(2, 40, 'name'),
			/** One or two sentences shown on the category page. */
			description: shortText(30, 220, 'description'),
			/** Position in navigation and category lists; lower comes first. */
			order: z.number().int().min(0).default(100),
		})
		.superRefine((value, ctx) => {
			if (value.name.toLowerCase() !== value.name.trim().toLowerCase()) {
				ctx.addIssue({ code: 'custom', path: ['name'], message: 'name has stray whitespace' });
			}
		}),
});

export const collections = { blog, tools, authors, categories };
