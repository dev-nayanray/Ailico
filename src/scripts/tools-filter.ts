/**
 * Client-side filters for the AI tools directory.
 *
 * Progressive enhancement: the page ships with every tool listed, so nothing
 * depends on this script. It reveals the filter controls, keeps them in the URL
 * so a filtered view can be shared, and hides cards that do not match.
 */
const form = document.querySelector<HTMLFormElement>('[data-tools-filter]');
const items = [...document.querySelectorAll<HTMLElement>('[data-tool]')];
// Named statusLine: `status` is a read-only string on window and must not be shadowed.
const statusLine = document.querySelector<HTMLElement>('[data-filter-status]');
const empty = document.querySelector<HTMLElement>('[data-filter-empty]');
const reset = document.querySelector<HTMLButtonElement>('[data-filter-reset]');

if (form && items.length > 0 && statusLine && empty) {
	form.hidden = false;

	const fields = [...form.querySelectorAll<HTMLInputElement>('input[name], select[name]')];

	// Radio groups contribute only their checked option; every other field its value.
	const readState = (): Record<string, string> =>
		Object.fromEntries(
			fields
				.filter((field) => field.type !== 'radio' || field.checked)
				.map((field) => [field.name, field.value.trim().toLowerCase()]),
		);

	const writeUrl = (state: Record<string, string>) => {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(state)) {
			if (value && value !== 'all' && value !== 'any') {
				params.set(key, value);
			}
		}
		const query = params.toString();
		history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
	};

	const apply = () => {
		const state = readState();
		const terms = state.q?.split(/\s+/).filter(Boolean) ?? [];
		let visible = 0;

		for (const item of items) {
			const matchesCategory = state.category === 'all' || item.dataset.category === state.category;
			const matchesPricing =
				state.pricing === 'any' ||
				(state.pricing === 'free-plan' && item.dataset.freePlan === 'true') ||
				item.dataset.pricing === state.pricing;
			const haystack = `${item.dataset.text ?? ''} ${item.dataset.keywords ?? ''}`;
			const matchesTerms = terms.every((term) => haystack.includes(term));
			const show = matchesCategory && matchesPricing && matchesTerms;
			item.hidden = !show;
			if (show) {
				visible += 1;
			}
		}

		statusLine.textContent =
			visible === items.length
				? `Showing all ${items.length} tools`
				: `Showing ${visible} of ${items.length} tools`;
		empty.hidden = visible > 0;
		writeUrl(state);
	};

	// Restore a shared or reloaded view.
	const params = new URLSearchParams(location.search);
	for (const field of fields) {
		const value = params.get(field.name);
		if (value !== null && field.type !== 'radio') {
			field.value = value;
		}
	}
	for (const field of fields) {
		if (field.type === 'radio' && field.value === params.get(field.name)) {
			field.checked = true;
		}
	}

	let timer: number | undefined;
	form.addEventListener('input', () => {
		window.clearTimeout(timer);
		timer = window.setTimeout(apply, 120);
	});
	form.addEventListener('change', apply);
	form.addEventListener('submit', (event) => event.preventDefault());
	reset?.addEventListener('click', () => {
		form.reset();
		const firstRadio = form.querySelector<HTMLInputElement>('input[name="category"]');
		if (firstRadio) {
			firstRadio.checked = true;
		}
		apply();
		(form.querySelector<HTMLInputElement>('input[name="q"]') ?? firstRadio)?.focus();
	});

	apply();
}
