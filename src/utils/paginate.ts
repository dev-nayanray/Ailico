/**
 * Pagination helpers shared by every archive so all of them use the same URL
 * shape: the first page at the base route, later pages at `<base>page/<n>/`.
 * Pure functions only.
 */

export function chunk<T>(items: readonly T[], size: number): T[][] {
	const pages: T[][] = [];
	for (let index = 0; index < items.length; index += size) {
		pages.push(items.slice(index, index + size));
	}
	return pages;
}

/** Value for a rest route parameter: undefined for page 1, "page/2" for page 2. */
export function pageParam(page: number): string | undefined {
	return page === 1 ? undefined : `page/${page}`;
}

/** Path of a page under a base route. */
export function pagePath(base: string, page: number): string {
	return page === 1 ? base : `${base}page/${page}/`;
}

/** Removes paging segments from a rest parameter value, e.g. "ai-tools/page/2" -> "ai-tools". */
export function stripPaging(param: string | undefined): string {
	return (param ?? '').replace(/\/?page\/\d+\/?$/, '').replace(/\/$/, '');
}

/** Page number from a rest parameter value. */
export function pageNumber(param: string | undefined): number {
	const match = (param ?? '').match(/page\/(\d+)/);
	return match?.[1] ? Number(match[1]) : 1;
}
