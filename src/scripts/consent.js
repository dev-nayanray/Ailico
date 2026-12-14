/*
 * Consent gate for Google Analytics and AdSense. Included only when one of the
 * two is configured. Nothing from either service is requested until the visitor
 * chooses, and the choice is remembered on this device.
 *
 * This is a simple, transparent gate for first-party analytics and ads. It is not
 * a Google-certified CMP, which AdSense requires for visitors in the EEA, the UK
 * and Switzerland. See docs/adsense.md.
 */
(function () {
	var KEY = 'ailico:consent';
	var config = document.querySelector('script[data-consent-config]');
	var banner = document.querySelector('[data-consent-banner]');
	var opener = document.querySelector('[data-consent-open]');
	if (!config || !banner) return;

	var data = JSON.parse(config.textContent || '{}');
	var analyticsStarted = false;
	var adsStarted = false;

	function read() {
		try {
			return localStorage.getItem(KEY);
		} catch (e) {
			return null;
		}
	}

	function loadScript(src) {
		var script = document.createElement('script');
		script.async = true;
		script.src = src;
		document.head.appendChild(script);
	}

	// Queue the commands first, then load the library: gtag replays them on arrival.
	function startAnalytics() {
		if (analyticsStarted || !data.ga) return;
		analyticsStarted = true;
		window.dataLayer = window.dataLayer || [];
		window.gtag =
			window.gtag ||
			function () {
				window.dataLayer.push(arguments);
			};
		window.gtag('consent', 'default', { analytics_storage: 'granted' });
		window.gtag('js', new Date());
		// A static site has one page view per load; enhanced measurement reports it.
		window.gtag('config', data.ga);
		loadScript('https://www.googletagmanager.com/gtag/js?id=' + data.ga);
	}

	function startAds(personalised) {
		if (adsStarted || !data.ads) return;
		adsStarted = true;
		window.adsbygoogle = window.adsbygoogle || [];
		if (!personalised) window.adsbygoogle.requestNonPersonalizedAds = 1;
		var units = document.querySelectorAll('ins.adsbygoogle');
		for (var i = 0; i < units.length; i++) window.adsbygoogle.push({});
		loadScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + data.ads);
	}

	function apply(allow) {
		if (allow) {
			startAnalytics();
		} else if (analyticsStarted) {
			// Withdrawing consent after loading: stop further collection.
			window.gtag('consent', 'update', { analytics_storage: 'denied' });
		}
		startAds(allow);
		banner.hidden = true;
		if (opener) opener.hidden = false;
	}

	function decide(allow) {
		try {
			localStorage.setItem(KEY, allow ? 'granted' : 'denied');
		} catch (e) {}
		apply(allow);
	}

	banner.addEventListener('click', function (event) {
		if (event.target.closest('[data-consent-accept]')) decide(true);
		if (event.target.closest('[data-consent-decline]')) decide(false);
	});

	if (opener) {
		opener.addEventListener('click', function () {
			banner.hidden = false;
			var first = banner.querySelector('button');
			if (first) first.focus();
		});
	}

	var choice = read();
	if (choice === 'granted') {
		apply(true);
	} else if (choice === 'denied') {
		apply(false);
	} else {
		banner.hidden = false;
	}
})();
