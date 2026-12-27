# ByteTrim 1.0.0 deployment

## Production identity

- Cloudflare Pages project is bytetrim.
- Production branch is main.
- Production application URL is https://bytetrim.pages.dev/.
- Public privacy policy URL is https://bytetrim.pages.dev/#/privacy.
- Store product ID is 9P9091C5S6FL.
- Immutable deployment URL is https://e4c87f0e.bytetrim.pages.dev/.
- Deployment ID is e4c87f0e-6eb3-4825-b6c3-b2e8402d8abe.
- Deployment uses Direct Upload of dist only. No source repository was uploaded or pushed.

Actual public-URL validation is recorded in ../store/validation.md. A successful upload alone is not proof that browser smoke tests passed.

## Tooling and authentication

Wrangler was absent globally. The release used npm's isolated runner with Wrangler 4.176.0, without adding a project dependency. The existing official OAuth login was authenticated and had Pages write access. Credentials were not copied into the repository. For a future expired session, run the official browser login. Never paste passwords or tokens into project files.

```sh
npx --yes wrangler@4.176.0 --version
npx --yes wrangler@4.176.0 whoami
npx --yes wrangler@4.176.0 login
```

The initial supported project-create command attempted Wrangler's new Workers delegation and failed before creating or deploying anything. Wrangler explicitly required --force to select direct Pages creation. The following then created the new project. The account's Pages project list was empty before creation. Do not repeat creation or apply --force to future deploys.

```sh
npx --yes wrangler@4.176.0 pages project create bytetrim --production-branch main --force
```

## Build and deploy

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run format:check
npm run build
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
npx --yes wrangler@4.176.0 pages deploy dist --project-name bytetrim --branch main --commit-dirty=true --commit-message 'ByteTrim v1.0.0 final release with dependency notices'
npx --yes wrangler@4.176.0 pages deployment list --project-name bytetrim --environment production --json
PLAYWRIGHT_BASE_URL=https://bytetrim.pages.dev PLAYWRIGHT_CHANNEL=chrome npm run test:browser
```

No commit SHA is claimed. The existing local repository has no commits or remotes. Wrangler printed a non-fatal HEAD lookup warning and uploaded the 20 audited static files. No GitHub repository was created or published.

The initial deployment was 6dd1fdb8-809a-4d13-8b5a-22a040b26677. It was updated on the same project to include dependency notices and restrict CSS scanning to application source. No unrelated deployment was modified. Bundled notices are public at /NOTICE.txt and /THIRD_PARTY_LICENSES.md and are precached.

## Updating the deployment

Keep this directory and the same Cloudflare project. Change the package version and release notes, run the checks above, inspect dist, then upload dist using the existing project and main branch. Use a release-appropriate commit message. Verify both the returned deployment URL and stable production URL, then run public browser and offline tests. Do not upload the source directory or use a different account/project inadvertently. Retain known-good local build artifacts if rollback is needed. No domain purchase or paid service is required by this workflow. CSS discovery is scoped to src; keep generated reports outside that directory. Vite generates bundled dependency licenses at build time. Maintain NOTICE.txt when app, Tailwind, Workbox or helper notices change.

## PWA compatibility

The manifest ID, start URL and scope remain /. The intentionally retained pixelpress-theme storage key preserves same-origin preferences. Cache revisions update app assets without deleting unrelated data. A different origin creates a separate installation and storage context. This first public Cloudflare deployment cannot automatically migrate an installation made from localhost or another host. Actual Windows installed-PWA update behavior remains pending.

## Microsoft Store packaging procedure

1. Complete Windows 10/11 Edge browser and installed-PWA checks for all six tools, downloads, workers/fallback, themes, offline restart and updates. Review PDF outputs in target viewers and run manual screen-reader checks.
2. In Partner Center, select the reserved ByteTrim product with Store ID 9P9091C5S6FL. Copy its exact Package/Identity/Name, Package/Identity/Publisher and publisher display name. Store ID is not the package identity or publisher value.
3. Validate the live URL using PWABuilder. Use its Windows packaging workflow with the actual product identity and a valid package version. Review generated manifest, artwork, capabilities and origin configuration. Do not guess identity values or rename an arbitrary archive to .msix.
4. Test the correctly identified package on Windows. Verify install/uninstall, first launch, offline launch, downloads, accessibility and upgrade behavior. Retain verification results with the release artifacts.
5. Review store/listing.md, store/assets, store/screenshots and store/validation.md. Complete Partner Center's required publisher, audience, category, age-rating, privacy and certification fields with accurate information. Publisher contact information must be supplied by the owner.
6. Request authorization before Store submission. No package has been generated or submitted during this deployment phase.

See [Microsoft's PWA packaging instructions](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/pwa/app-package-requirements) and [Store publication guidance](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store).
