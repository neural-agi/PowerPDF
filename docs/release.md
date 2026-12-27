# ByteTrim release preparation

ByteTrim is the reserved Microsoft Store product name. The npm package is bytetrim and the application version is 1.0.0.

The branding update covers the interface, settings, help, document title, metadata, manifest names, privacy policy, PDF producer and creator fields, branded ZIP names, fallback PDF filenames, icons, screenshots and listing materials.

The Microsoft Store product ID is 9P9091C5S6FL. The parent repository directory retains its existing name. Processing functions, dependencies and dependency versions are preserved.

## Compatible identifiers

The legacy pixelpress-theme local-storage key is retained intentionally so existing same-origin theme preferences continue to work. Preference reset continues to remove only that app-specific key.

The manifest ID, scope and start URL remain /. The generated Workbox cache names have no product-name identifier to rename. Normal content revisions update cached assets without clearing unrelated browser data. A deployment on a new origin has separate browser storage.

## Current assets and evidence

- Application icons and favicon are in public/icons and public/favicon.ico.
- Original Store icon source assets are in store/assets.
- Actual Store screenshots are in store/screenshots.
- Current ByteTrim audit screenshots and validation evidence are in artifacts/bytetrim.
- artifacts/phase5 is historical evidence of the former PixelPress identity and is retained without rewriting its measurements or screenshots.

## Release gates

Windows 10/11 Edge and installed-PWA checks, manual screen-reader testing, broader PDF-viewer compatibility review, long-duration memory testing, and Store packaging/certification remain pending. Cloudflare Pages deployment is authorized. Store submission is not authorized. See deployment.md and ../store/validation.md for the current status.
