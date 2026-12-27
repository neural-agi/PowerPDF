# ByteTrim 1.0.0 release validation

Validation date is 2026-12-20. Store product ID is 9P9091C5S6FL.

## Deployment status

Cloudflare Pages Direct Upload completed for project bytetrim, production branch main. The public application returned HTTPS 200 in Chrome and all six tools produced downloaded outputs from synthetic inputs.

- Production URL is https://bytetrim.pages.dev/.
- Public privacy policy is https://bytetrim.pages.dev/#/privacy.
- Immutable deployment URL is https://e4c87f0e.bytetrim.pages.dev/.
- Deployment ID is e4c87f0e-6eb3-4825-b6c3-b2e8402d8abe.
- The immutable deployment returned HTTPS 200. All 20 deployed files matched the local dist files byte-for-byte by SHA-256. Only 20 generated dist assets, totaling 946,055 uncompressed bytes, were uploaded. No source files, tests, audit screenshots, credentials or Store materials are in that upload.

## Environment

macOS arm64, Apple M5, Node 26.5.0, npm 12.2.3, Chrome 159.0.8154.110, Playwright 1.66.1, axe-core 4.14.1 and Wrangler 4.176.0. There was no actual Windows environment. Browser tests are automated Chrome checks rather than Windows or assistive-technology certification.

## Actual checks

- npm ci succeeded. It installed the locked dependencies and reported a blocked optional fsevents installation script. The build and tests succeeded without enabling it.
- Strict TypeScript, ESLint, Prettier, the production build and all 53 unit tests passed.
- The final local production browser suite passed all 21 tests in 35.2 seconds, including all six tools offline, image workers and fallback, repeated processing and resource cleanup, queue cancellation, partial failure/retry, ZIP contents, encrypted/corrupted PDF rejection, output PDF reopening and page dimensions.
- The final public browser run passed all 21 tests with one worker in 53.6 seconds. The ten-image mixed PNG/JPEG/WebP batch cases passed for compression, resizing and conversion using both worker and forced fallback paths. Theme interactions remained available during processing. These timings are smoke-test observations, not cross-device performance benchmarks.
- A separate public audit generated and downloaded an image result from each image tool, a two-page merged PDF, a two-page extracted PDF and a three-page mixed-format image PDF. Each PDF reopened programmatically.
- The service worker activated with scope https://bytetrim.pages.dev/. The cache contained the application shell, PDF chunk, image worker and local artwork. Offline reload and processing passed across all six tools; the privacy policy also reloaded from the service worker while offline.
- Chrome reported no installability errors and fired beforeinstallprompt in a persistent browser profile. This verifies browser installability criteria. Actual OS installation, taskbar behavior and Windows installed-app restart/update remain pending.
- All manifest icons, maskable icon, favicon and touch icon returned HTTP 200 with image types. Manifest names are ByteTrim; ID, scope and start URL are /. Settings displayed Version 1.0.0.
- Direct hash-route navigation loaded all six tools, settings and the privacy policy. The app uses hash routing. The documented privacy URL includes #/privacy and requires JavaScript.
- Document title, English language, responsive viewport, description and theme-color metadata were checked. The site does not require sign-in. No separate search-engine indexing guarantee is claimed.
- Thirty-six populated-tool screenshots covered 1920 × 1080, 1366 × 768 and 390 × 844 in both themes with zero horizontal overflow. Representative screenshots from all six tools were visually inspected. Twelve axe scans across all tools in light/dark reported zero violations.
- The separate public audit recorded zero page/console errors, failed HTTP responses or unexpected network requests. All recorded requests were GETs to the app's own origin or its blob URLs. Synthetic inputs and outputs were not uploaded.
- Six Store screenshots were recaptured from the actual public deployment at 1920 × 1440. Settings evidence includes the 1.0.0 version display.

## Failures investigated

The first local test attempt failed because a test imported package JSON without Node's required JSON import attribute. Test imports were corrected. The application version still comes from package.json.

Direct curl and Node HTTP requests to the new Pages host encountered TLS connection resets in this environment. The first public run had 20 passes and one failed Node manifest request. Manifest validation was changed to use the actual browser fetch path. A subsequent parallel public run had 19 passes, a service-worker-control timeout and an assertion that assumed zero main-thread bitmap closes. The cleanup test now measures live resources, allowing a correctly cleaned-up main-thread fallback. The final serial public suite passed all 21 tests. After the final license-notice deployment, the first public rerun had 20 passes and a connection reset on the initial navigation of the worker-fallback test. The operation itself did not run in that failed case. A further complete run passed all 21 tests without retries in 53.6 seconds. These earlier failures are not omitted from the release record. No processing algorithm was changed.

## Final release hardening

The artifact review found missing distributed dependency notices and CSS builds that changed when audit reports were written. Vite now emits THIRD_PARTY_LICENSES.md, NOTICE.txt preserves application, Tailwind, Workbox and runtime-helper notices, and both files are precached. JSZip is used under its MIT option. Style discovery is limited to src so release reports and browser-test changes no longer inject unused utilities. Two consecutive builds were compared by SHA-256 and every file was identical. These changes preserve processing behavior. The final build contains 20 static files and the PWA build reports 22 precache entries.

## Dependency and source audit

Runtime npm audit reported zero vulnerabilities. The complete audit reported four moderate development-only findings in glob, minimatch, workbox-build and vite-plugin-pwa. These involve build-time glob traversal, ignore/escape behavior and denial-of-service cases. User documents do not feed build patterns. No force upgrade or dependency override was applied; npm's suggested fix changes the PWA plugin's major version. Review a compatible upstream build-tool update separately.

A filename and pattern scan of 246 project files outside dependencies, Git internals and generated test/build output found no suspected private keys, recognizable GitHub/AWS tokens or long credential assignments, and no environment files, private document candidates or installer archives. Pattern scans cannot guarantee absence of every possible secret. The production directory was independently restricted to static HTML, JS, CSS, PNG, ICO and manifest files. No source maps were included.

Git has no configured remote or commits. Source remains local. The parent PixelPress directory was not renamed. Wrangler local state and .dev.vars files are ignored. Historical and current audit evidence remains outside dist.

## Compatibility and remaining Store gates

The legacy pixelpress-theme key and stable manifest identity preserve compatible same-origin preferences. Automated production tests verified the retained preference and unrelated storage. Browser origin changes do not migrate installed apps or preferences. This first public Pages deployment does not automatically replace a localhost or differently hosted PixelPress installation. Windows installed-PWA upgrade compatibility has not been confirmed.

Windows 10/11 Edge and installed-app checks, manual screen-reader review, broader PDF-viewer compatibility and longer-duration memory testing remain pending. PDF parsing/copying/serialization still has bounded main-thread limitations. Encrypted PDFs are unsupported. Signatures, forms, bookmarks and accessibility tags are not guaranteed; page resources and active content may remain. The app is not a sanitizer or secure redaction tool.

Before Store submission, obtain the exact Partner Center package identity and publisher values for 9P9091C5S6FL, create a correctly identified Windows package using the official workflow, test it on Windows, and complete publisher/contact, audience, ratings, listing and certification details. No MSIX or other Store package was created, and nothing was submitted. Store submission requires separate authorization.

## Evidence

- ../artifacts/release-1.0.0/production-audit.json records public smoke results, downloads, network requests, metadata, installability, cache entries, axe scans and screenshot configurations.
- ../artifacts/release-1.0.0/deployment-integrity.json records the 20 production asset hashes and exact matches.
- ../artifacts/release-1.0.0/build-reproducibility.json records two identical build snapshots.
- ../artifacts/release-1.0.0/dependency-audit.json and runtime-audit.json contain actual npm audit output.
- ../artifacts/release-1.0.0/screenshots contains current production screenshots.
- screenshots contains the six current Store captures; assets contains the original ByteTrim artwork.
- ../docs/deployment.md documents deployment and update commands and Store packaging steps.
- ../artifacts/bytetrim/report.md is the historical 0.1.0 rebrand report and has not been rewritten to claim current release results.
