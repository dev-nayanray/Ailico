/*
 * Theme toggle and mobile menu. Both controls are hidden in the markup and only
 * revealed here, so a visitor without JavaScript never meets a dead button.
 */
(function () {
	var root = document.documentElement;
	var mq = window.matchMedia('(prefers-color-scheme: dark)');
	var theme = document.querySelector('[data-theme-toggle]');

	if (theme) {
		var sync = function () {
			var saved = root.getAttribute('data-theme');
			var dark = saved ? saved === 'dark' : mq.matches;
			theme.setAttribute('data-mode', dark ? 'dark' : 'light');
			// The name describes the action, so it changes with the state.
			theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
		};
		sync();
		theme.hidden = false;
		mq.addEventListener('change', sync);
		theme.addEventListener('click', function () {
			var next = theme.getAttribute('data-mode') === 'dark' ? 'light' : 'dark';
			root.setAttribute('data-theme', next);
			try {
				localStorage.setItem('ailico:theme', next);
			} catch (e) {}
			sync();
		});
	}

	var toggle = document.querySelector('[data-nav-toggle]');
	var nav = document.getElementById('site-nav');

	if (toggle && nav) {
		var setOpen = function (open) {
			nav.setAttribute('data-open', String(open));
			toggle.setAttribute('aria-expanded', String(open));
			toggle.setAttribute('data-icon', open ? 'close' : 'menu');
		};
		setOpen(false);
		toggle.hidden = false;
		toggle.addEventListener('click', function () {
			setOpen(nav.getAttribute('data-open') !== 'true');
		});
		nav.addEventListener('click', function (event) {
			if (event.target.closest('a')) setOpen(false);
		});
		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && nav.getAttribute('data-open') === 'true') {
				setOpen(false);
				toggle.focus();
			}
		});
		window.matchMedia('(min-width: 64rem)').addEventListener('change', function (event) {
			if (event.matches) setOpen(false);
		});
	}
})();
