/**
 * Search behaviour for /search/. Loads the static index once, filters it with
 * the shared ranking function and renders results with DOM APIs only: no
 * strings from the query or the index are ever parsed as HTML.
 */
import { searchDocuments, type SearchDocument } from '../utils/search.ts';
import { formatDate } from '../utils/dates.ts';

const root = document.querySelector<HTMLElement>('[data-search]');

if (root) {
	const form = root.querySelector<HTMLFormElement>('[data-search-form]');
	const input = root.querySelector<HTMLInputElement>('input[name="q"]');
	const list = root.querySelector<HTMLElement>('[data-search-results]');
	const status = root.querySelector<HTMLElement>('[data-search-status]');
	const empty = root.querySelector<HTMLElement>('[data-search-empty]');
	const emptyText = root.querySelector<HTMLElement>('[data-search-empty-text]');
	const idle = root.querySelector<HTMLElement>('[data-search-idle]');
	const loading = root.querySelector<HTMLElement>('[data-search-loading]');

	if (form && input && list && status && empty && emptyText && idle && loading) {
		let index: SearchDocument[] | null = null;
		let pending: Promise<void> | null = null;
		let request = 0;

		const load = (): Promise<void> => {
			if (!pending) {
				pending = fetch('/search-index.json', { headers: { Accept: 'application/json' } })
					.then((response) => {
						if (!response.ok) {
							throw new Error(`Search index returned ${response.status}`);
						}
						return response.json() as Promise<SearchDocument[]>;
					})
					.then((data) => {
						index = Array.isArray(data) ? data : [];
					})
					.catch(() => {
						index = [];
						status.textContent = 'Search is unavailable right now. Please try again, or browse the archive.';
					});
			}
			return pending;
		};

		const show = (element: HTMLElement | null, visible: boolean) => {
			if (element) {
				element.hidden = !visible;
			}
		};

		const render = (doc: SearchDocument) => {
			const item = document.createElement('li');
			const article = document.createElement('article');

			const title = document.createElement('p');
			title.className = 'result-title';
			const link = document.createElement('a');
			link.href = doc.url;
			link.textContent = doc.title;
			title.append(link);

			const description = document.createElement('p');
			description.className = 'result-desc';
			description.textContent = doc.description;

			const meta = document.createElement('p');
			meta.className = 'result-meta';
			meta.textContent =
				doc.type === 'tool'
					? `Tool · ${doc.category}`
					: `Article · ${doc.category}${doc.publishedAt ? ` · ${formatDate(doc.publishedAt)}` : ''}`;

			article.append(title, description, meta);
			item.append(article);
			return item;
		};

		const run = async (rawQuery: string) => {
			const query = rawQuery.trim();
			const current = ++request;

			if (!query) {
				show(idle, true);
				show(loading, false);
				show(empty, false);
				show(list, false);
				list.replaceChildren();
				status.textContent = '';
				return;
			}

			show(idle, false);
			show(empty, false);
			show(list, false);
			loading.textContent = `Searching for “${query}”…`;
			show(loading, true);

			await load();
			if (current !== request) {
				return; // A newer query has superseded this one.
			}
			show(loading, false);

			const results = searchDocuments(index ?? [], query);
			const fragment = document.createDocumentFragment();
			for (const result of results) {
				fragment.append(render(result));
			}
			list.replaceChildren(fragment);
			status.textContent =
				results.length === 0
					? `No results for “${query}”.`
					: `${results.length} ${results.length === 1 ? 'result' : 'results'} for “${query}”.`;

			if (results.length === 0) {
				emptyText.textContent = `Nothing on Ailico matched “${query}”. Try fewer or different words, or browse the archive instead.`;
				show(empty, true);
			} else {
				show(list, true);
			}
		};

		const syncUrl = (query: string) => {
			const trimmed = query.trim();
			const url = trimmed ? `/search/?q=${encodeURIComponent(trimmed)}` : '/search/';
			history.replaceState(null, '', url);
		};

		let timer: number | undefined;
		input.addEventListener('input', () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				syncUrl(input.value);
				void run(input.value);
			}, 180);
		});

		form.addEventListener('submit', (event) => {
			event.preventDefault();
			window.clearTimeout(timer);
			syncUrl(input.value);
			void run(input.value);
		});

		// A shared or reloaded query string restores the same result list.
		const initial = new URLSearchParams(location.search).get('q') ?? '';
		input.value = initial;
		void run(initial);
	}
}
