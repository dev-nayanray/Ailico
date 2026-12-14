/**
 * Structured data builders. Each function returns plain data for one visible
 * page element, and nothing else: no ratings, reviews or credentials the page
 * does not actually show.
 */

export interface SchemaSite {
	readonly name: string;
	readonly url: string;
	readonly description: string;
	readonly language?: string;
}

/** Organization that publishes the site. Referenced by articles as `publisher`. */
export function organizationSchema(site: SchemaSite) {
	return {
		'@type': 'Organization',
		'@id': `${site.url}/#organization`,
		name: site.name,
		url: `${site.url}/`,
		description: site.description,
		logo: { '@type': 'ImageObject', url: `${site.url}/images/ailico-mark.png`, width: 512, height: 512 },
	};
}

/** WebSite with a search action pointing at the site's own search page. */
export function websiteSchema(site: SchemaSite) {
	return {
		'@type': 'WebSite',
		'@id': `${site.url}/#website`,
		url: `${site.url}/`,
		name: site.name,
		description: site.description,
		inLanguage: site.language,
		publisher: { '@id': `${site.url}/#organization` },
		potentialAction: {
			'@type': 'SearchAction',
			target: { '@type': 'EntryPoint', urlTemplate: `${site.url}/search/?q={search_term_string}` },
			'query-input': 'required name=search_term_string',
		},
	};
}

export function webpageSchema(site: SchemaSite, url: string, name: string, description: string) {
	return {
		'@type': 'WebPage',
		'@id': `${url}#webpage`,
		url,
		name,
		description,
		inLanguage: site.language,
		isPartOf: { '@id': `${site.url}/#website` },
		about: { '@id': `${site.url}/#organization` },
	};
}

export function breadcrumbSchema(items: readonly { name: string; url: string }[]) {
	return {
		'@type': 'BreadcrumbList',
		'@id': `${items[0]?.url ?? ''}#breadcrumb`,
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: item.url,
		})),
	};
}

export interface SchemaAuthor {
	readonly type: 'Person' | 'Organization';
	readonly name: string;
	readonly url?: string;
}

export interface SchemaArticle {
	readonly title: string;
	readonly description: string;
	readonly url: string;
	readonly publishedAt: string;
	readonly updatedAt?: string;
	readonly author: SchemaAuthor;
	readonly imageUrl: string;
	readonly imageAlt?: string;
	readonly tags: readonly string[];
	readonly section: string;
	/** Number of words in the article body. Omitted from the schema when unknown. */
	readonly wordCount?: number | undefined;
}

export function blogPostingSchema(site: SchemaSite, article: SchemaArticle) {
	const author = {
		'@type': article.author.type,
		name: article.author.name,
		url: `${site.url}/about/`,
	};
	return {
		'@type': 'BlogPosting',
		'@id': `${article.url}#article`,
		headline: article.title,
		description: article.description,
		url: `${article.url}#article`,
		mainEntityOfPage: { '@id': `${article.url}#webpage` },
		datePublished: article.publishedAt,
		dateModified: article.updatedAt ?? article.publishedAt,
		author,
		publisher: { '@id': `${site.url}/#organization` },
		image: {
			'@type': 'ImageObject',
			url: article.imageUrl,
			...(article.imageAlt ? { caption: article.imageAlt } : {}),
		},
		articleSection: article.section,
		keywords: article.tags.join(', '),
		inLanguage: site.language,
		...(typeof article.wordCount === 'number' ? { wordCount: article.wordCount } : {}),
	};
}

export function collectionPageSchema(site: SchemaSite, url: string, name: string, description: string) {
	return { ...webpageSchema(site, url, name, description), '@type': 'CollectionPage' };
}

/**
 * Minimal SoftwareApplication for a directory listing: only what the page shows.
 * Deliberately no offers, ratings or reviews, which the page does not contain.
 */
export function softwareApplicationSchema(input: {
	url: string;
	name: string;
	description: string;
	website: string;
	applicationCategory?: string;
	operatingSystem?: string;
}) {
	return {
		'@type': 'SoftwareApplication',
		'@id': `${input.url}#tool`,
		name: input.name,
		description: input.description,
		url: input.url,
		sameAs: input.website,
		...(input.applicationCategory ? { applicationCategory: input.applicationCategory } : {}),
		...(input.operatingSystem ? { operatingSystem: input.operatingSystem } : {}),
	};
}

/**
 * Safe JSON for embedding in a <script> element: `<` and friends are escaped so
 * content can never close the tag, and U+2028/2029 stay valid in JavaScript.
 */
export function serializeJsonLd(data: unknown): string {
	return JSON.stringify(data)
		.replace(/</g, '\\u003c')
		.replace(/>/g, '\\u003e')
		.replace(/&/g, '\\u0026')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}
