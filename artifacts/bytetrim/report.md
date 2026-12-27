# ByteTrim branding validation

The application is rebranded to ByteTrim. Its version remains 0.1.0. The npm package is bytetrim, and both root package-name fields in package-lock.json are synchronized.

## Changes

- Updated the interface, settings, help, page titles, metadata, PWA name and short name, privacy policy, README and AGENTS.md.
- Added CHANGELOG.md, current release documentation and a local Store listing draft.
- Updated PDF producer and creator metadata to ByteTrim, the blank-name PDF fallback to bytetrim.pdf, and branded ZIP downloads to bytetrim-results.zip and bytetrim-pdfs.zip. User-derived filenames and generic tool defaults keep their existing behavior.
- Replaced the pixel-P mark with an original stylized pixel-B and blue output pixel. Regenerated favicon, 16/32/48/180/192/512/1024-pixel application icons and a 512-pixel maskable icon.
- Generated Store icon source assets at 44, 50, 150 and 300 pixels.
- Captured 36 full tool configurations across six tools, three viewports and two themes, six empty states, and additional settings and batch screenshots. Store screenshots use an actual 1920 × 1440 desktop viewport so all processing and download controls fit in the frame.
- Preserved processing algorithms, architecture, the parent project directory, npm dependencies and dependency versions.

## Compatible identifiers

The legacy pixelpress-theme local-storage key is deliberately retained. The document bootstrap, theme hook and preference reset use the same key, preserving existing same-origin preferences and leaving unrelated storage untouched.

The manifest ID, start URL and scope stay /. Workbox has no product-specific cache prefix to replace. Normal asset revisions update application assets without indiscriminately deleting browser caches.

## Stale-reference review

The source, tests, metadata, package files, scripts, documentation and Store materials were searched case-insensitively for the former name.

Remaining references are intentional compatibility-key references, assertions that prevent stale visible branding, historical changelog and release notes, and archived Phase 5 evidence. Current public interface text, manifest names, PDF metadata, branded filenames, Store listing copy and artwork use ByteTrim. The unchanged parent directory name can appear in local file paths.

## Actual validation

- npm run build passed, including service-worker generation and 20 precache entries.
- npm run typecheck passed with strict TypeScript.
- npm run lint passed.
- npm run format:check passed.
- npm test passed 53 tests across five files.
- PLAYWRIGHT_CHANNEL=chrome npm run test:browser passed 21 tests across five files.
- Offline tests passed for all six tools, including the new ByteTrim identity and legacy-theme compatibility check.
- ZIP download tests verified the ByteTrim filenames. PDF unit tests verified ByteTrim producer and creator metadata and the fallback filename.
- The lockfile was compared against its pre-rebrand snapshot. Only the two package-name fields differ. Dependency versions and application version are identical.
- The screenshot audit found zero horizontal overflow and zero browser console errors in 36 tool configurations.
- Twelve tool axe scans and two settings-confirmation axe scans reported zero violations.
- Store screenshot dimensions were checked programmatically. All six final images are 1920 × 1440.
- Small 16/32/48-pixel icon rasters were enlarged for visual review.

Validation used Chrome 159.0.8154.110 on macOS arm64 and Node 26.5.0.

## Evidence

- screenshots/ contains current branded application screenshots and audit data.
- store-capture/ contains the six taller desktop captures and their audit.
- store-contact.jpg provides a contact sheet of the six final Store screenshots.
- brand-review.png shows the small ByteTrim icon rasters.
- ../../store/screenshots/ contains the six actual Store listing screenshots.
- ../../store/assets/ contains Store icon sources.
- ../../store/listing.md contains the Store listing draft and Microsoft image-guidance links.
- ../../docs/release.md contains current release preparation notes.
- ../phase5/ is preserved historical PixelPress evidence.

## Release status

Windows/Edge and installed-app verification, manual screen-reader checks, broader PDF-viewer compatibility, long-duration memory testing, deployment URLs and Store packaging/certification remain pending as documented before the rebrand.

No deployment, publication, remote push or Store package generation was performed. Deployment instructions are awaited.
