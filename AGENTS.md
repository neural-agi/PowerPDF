# ByteTrim conventions

- Use npm and commit lockfile changes alongside dependency changes. Use Node.js 22.12+ on the 22.x line or Node.js 24+.
- Work within the two-hour sprint. Phase 1 targets approximately 15 minutes for the shell and initial compressor. Phase 2 targets approximately 20 minutes for the shared image engine and single-image tools.
- Keep image and PDF code in `src/features/images` and `src/features/pdf`. Keep shell and routing in `src/app`, shared UI in `src/components`, and browser integration in `src/hooks`. Use `src/workers` for image processing workers.
- Use strict TypeScript, native accessible controls, Tailwind and Lucide. Target current Chromium-based browsers on Windows 10/11. Use local assets and system fonts.
- Process user files on the device. Keep file contents and file names out of network requests, service worker caches, persistent storage and logs. Revoke object URLs when their consumers finish using them.
- Phase 3 adds batches and workers to the image tools. Keep the queue limits in batchQueue.ts conservative and run at most two jobs concurrently. Phase 4 implements local PDF merge, split and image embedding through pdf-lib. Reject encrypted PDFs. Keep PDF limits conservative, yield between pages, and disclose main-thread processing and advanced-feature limitations.
- Keep the project static. Exclude backends, accounts, tracking, ads and remote file-processing APIs.
- Run type checking, linting, tests and a production build before handing off. Check the PWA on the preview server and report actual results. Publishing and pushing require separate authorization.

- Phase 5 is a feature freeze. Limit changes to product polish, accessibility and release-blocking fixes. Use the package version as the single source of truth. Keep original brand assets reproducible.

- Production release 1.0.0 uses Cloudflare Pages Direct Upload of `dist` only. Keep source local unless explicitly authorized otherwise. Store product ID is 9P9091C5S6FL. Follow `docs/deployment.md` for updates. Do not infer Windows or installed-app validation from macOS Chrome tests. Store submission and correctly identified package generation require their own release steps.
