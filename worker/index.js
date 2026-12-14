// Serves the site's static files (dist/). The Worker code runs only for the paths in
// "run_worker_first" in wrangler.jsonc; every other request goes straight to the assets.
//
// Search engine ownership files must be served at their exact .html URL. The site's
// "force-trailing-slash" setting would redirect them, so they are answered here.
const VERIFICATION_FILES = {
	'/googlea5383c7ac9a7d991.html': 'google-site-verification: googlea5383c7ac9a7d991.html',
};

export default {
	async fetch(request, env) {
		const body = VERIFICATION_FILES[new URL(request.url).pathname];
		if (body !== undefined) {
			return new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
		}
		return env.ASSETS.fetch(request);
	},
};
