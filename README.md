# PowerPDF

PowerPDF is the public repository for ByteTrim, a desktop-first progressive web app for local image and PDF utilities. The image tools accept individual images and mixed PNG, JPEG and WebP batches. Image processing runs inside the browser on your device.

- **Repository:** https://github.com/neural-agi/PowerPDF
- **Web app:** https://bytetrim.pages.dev/
- **Current web and Microsoft Store identity:** ByteTrim (Store ID `9P9091C5S6FL`)
- **Planned Android identity:** Power PDF & Image Editor (`com.powerpdf.editor`). Android implementation has not started; the Android application ID is a planning target and does not change the existing Windows package identity.

## Run locally

Use Node.js 22.12+ on the 22.x line or Node.js 24+ with npm.

```sh
npm ci
npm run dev
```

Use `npm run build` and then `npm run preview` to test the production PWA. The service worker caches the app shell after the first successful online load. Once the service worker controls the page, reload offline to verify that the application still works. The development server does not register a service worker.

## Image tools

- **Compress** to JPEG or WebP by quality or maximum size. Quality estimates use a local trial encode, scaled up from a sample for large images. Target mode checks exact output bytes and can reduce dimensions. Targets use decimal units (1 KB = 1,000 bytes). A target can be too small for the available codec.
- **Resize** by pixels or percentage. Aspect ratio lock preserves the source proportions, and unlocked dimensions can change them. Locked presets fit the image within the chosen bounds. Upscaling is opt-in.
- **Convert** to JPEG, PNG or WebP. PNG and WebP preserve transparency. JPEG uses a solid background, configurable in the converter. PNG encoding is lossless and has no quality setting.

Input files are limited to 50 MiB. Source and output dimensions are limited to 8,192 pixels per side and 32 megapixels. Exports are still images and do not copy source metadata.

## Batch processing

Choose multiple files or drop them into the source area. Files are validated independently. Duplicate selections with the same name, byte size and MIME type are skipped. This metadata check can also skip distinct files sharing those attributes.

Batch settings apply to every queued image. Empty resize dimensions keep original dimensions, percentage mode scales each original, and locked pixel dimensions fit each image within the requested bounds. Process all handles pending and cancelled items. Retry failed retries processing failures. Reprocess all clears outputs and runs valid inputs again.

Download completed results individually or create a ZIP containing only completed outputs. Targets that cannot be reached remain downloadable and show their actual achievement status.

Limits are configured in `src/features/images/batchQueue.ts`. Defaults allow 30 files, 200 MiB of total input, 150 MiB of retained output and two simultaneous jobs. Source files stay compressed in the queue. Workers decode on demand and are terminated after a job or cancellation. A capability-detected fallback uses the main-thread Canvas engine. Cancelling fallback work prevents results from being retained, though an in-flight browser encode may need to finish before memory is released. ZIP creation is local, uses stored entries, and temporarily allocates additional memory for the archive.

## PDF tools

- **Merge PDF** validates each input independently and copies pages in the displayed document order. Use the up and down controls to change the order.
- **Split PDF** extracts a range into one PDF, exports every page separately, or groups pages into fixed intervals. Expressions such as `1-3,7,10-12` use one-based pages. Overlaps and duplicates appear once in original document order. The final interval can contain fewer pages. Multiple outputs can be downloaded individually or as a ZIP.
- **Images to PDF** normalizes JPEG, PNG and WebP images with the existing image engine. JPEG sources are re-encoded at 95% quality. Other formats embed as PNG. Images retain aspect ratio. Fit mode shows the whole image, and fill mode clips image edges within the margins. Transparent pixels show the chosen page background. Original-image sizing uses 96 pixels per inch plus margins, and the selected orientation sets page orientation.

PDF limits in `src/features/pdf/pdfEngine.ts` allow 20 inputs, 50 MiB per file, 100 MiB of cumulative input, 300 total pages, and 100 MiB of combined output. Image inputs retain the existing 32-megapixel and 8,192-pixel side limits, with a 64-megapixel combined limit for an image PDF. ZIP creation needs additional temporary memory.

PDF processing yields between files and pages. Parsing and some copying, embedding and serialization work still runs on the main thread and may briefly pause the interface. The Discard operation control suppresses output and stops further steps at the next yield point. It waits for any in-flight step to finish before another operation can start.

Encrypted PDFs are rejected without attempting to unlock them. Corrupted or unsupported inputs produce errors. Merge and split preserve page dimensions and rotation in verified synthetic fixtures. Document-level source title, author, subject, keywords and XMP are omitted. New outputs include ByteTrim creator and producer fields and new timestamps. Copied page resources and annotations can retain metadata and active content. The tools do not sanitize PDFs. Preservation of signatures, interactive forms, outlines/bookmarks, accessibility tags and other advanced features is unsupported and requires review in a PDF viewer.

## Settings and release status

Settings and help is available from the sidebar. It shows the exact application version, theme preference, formats and limits, and the privacy policy. Clearing saved preferences requires confirmation and removes only ByteTrim's theme preference. Application assets remain cached for offline use.

The app is version 1.0.0. Feature development is frozen for this release. Windows/Edge verification, broad PDF-viewer compatibility review and Microsoft Store packaging and certification remain pending.

Original icons are maintained by `scripts/generate-icons.py` using Pillow. This maintenance script is optional and is not part of the npm build. The stylized pixel B and detached blue output pixel use the same navy and blue palette as the application.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run format:check
npm run build
npx playwright install chromium
npm run test:browser
```

The browser suite starts a local production preview. To use an existing Chrome installation, set `PLAYWRIGHT_CHANNEL=chrome`.

## Distribution

Production uses Cloudflare Pages Direct Upload. Only `dist` is uploaded. See `docs/deployment.md` for the verified URL, pinned Wrangler commands and update procedure. Source code is not published to GitHub.

The manifest and original ByteTrim pixel-B icons support PWA installation. Microsoft Store product ID is `9P9091C5S6FL`. Windows packaging, certification and submission remain pending. All six image and PDF tools are implemented.

The app's privacy policy is available at `/#/privacy`. Production is https://bytetrim.pages.dev/ and the public policy is https://bytetrim.pages.dev/#/privacy. Bundled license notices are served at `/NOTICE.txt` and `/THIRD_PARTY_LICENSES.md`, including offline. Source code is published in the public [neural-agi/PowerPDF repository](https://github.com/neural-agi/PowerPDF). Repository publication does not change the Cloudflare deployment or Microsoft Store submission.

## Branding compatibility

ByteTrim retains the legacy `pixelpress-theme` storage key for existing same-origin theme preferences. The manifest ID, start URL, scope and generated Workbox cache naming are stable. Clearing saved preferences removes this app-specific key. Storage on a different deployment origin is managed independently by the browser. Historical evidence in `artifacts/phase5` records the former PixelPress branding. Current release materials live in `docs/release.md` and `store/listing.md`.
