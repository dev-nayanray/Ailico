# Fonts

Self-hosted so builds are hermetic (no requests to a third-party font CDN at build
or run time). Loaded through Astro's built-in fonts API with the `local()` provider
(see `astro.config.mjs`), which emits the `@font-face` rules, preload links and
metric-adjusted fallback fonts.

| File | Family | Style | Latin subset, variable | License |
| --- | --- | --- | --- | --- |
| `Petrona-latin-var.woff2` | Petrona | normal, wght 100–900 | 43,944 bytes | OFL 1.1 (`OFL-Petrona.txt`) |
| `Petrona-italic-latin-var.woff2` | Petrona | italic, wght 100–900 | 47,284 bytes | OFL 1.1 (`OFL-Petrona.txt`) |
| `SchibstedGrotesk-latin-var.woff2` | Schibsted Grotesk | normal, wght 400–900 | 46,752 bytes | OFL 1.1 (`OFL-SchibstedGrotesk.txt`) |
| `SchibstedGrotesk-italic-latin-var.woff2` | Schibsted Grotesk | italic, wght 400–900 | 50,300 bytes | OFL 1.1 (`OFL-SchibstedGrotesk.txt`) |

- Source: Google Fonts CSS API v2 (`fonts.gstatic.com`), Latin subset only.
- Retrieved: 2026-12-14.
- SHA-256
  - `Petrona-latin-var.woff2` `16ffbbb1cc89702991e58dce6a0a0b09e3ae6ddd7b71947ebfde9148996c4874`
  - `Petrona-italic-latin-var.woff2` `7ef5c01d9e188aaf55349d3d000c275fee0c9606d18a99411be2364e45ecfe66`
  - `SchibstedGrotesk-latin-var.woff2` `4c8b93f431d462c696e12b9d6a033feb3394d36e66e781357c496b95d8a75e05`
  - `SchibstedGrotesk-italic-latin-var.woff2` `4c72510c1a185a7b7ae2c9e402fbe531a58b74c95f4d2450f4d58482213c65f7`

Only the Latin subset is bundled. English copy is fully covered; characters outside
it (for example extended Latin letters) fall back to the next font in the stack. To
support another script, add its subset file as an extra `variants` entry in
`astro.config.mjs` with the matching `unicodeRange`.
