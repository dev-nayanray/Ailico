/*
 * Runs first in <head>, before the body is painted.
 * 1. Flags that scripting is available, so styles can collapse the mobile menu
 *    without it flashing open.
 * 2. Applies a saved theme choice. Without one, the CSS follows the system
 *    preference through color-scheme, so no script is needed for dark mode.
 */
(function (d, k) {
	d.classList.add('js');
	try {
		var t = localStorage.getItem(k);
		if (t === 'light' || t === 'dark') d.setAttribute('data-theme', t);
	} catch (e) {}
})(document.documentElement, 'ailico:theme');
