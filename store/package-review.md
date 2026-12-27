# ByteTrim PWABuilder package inspection

## Result and scope

The latest matching download was `ByteTrim (1).zip` from the user's Downloads folder, 1,286,609 bytes. It is newer than `ByteTrim.zip`. Its filesystem modification time is 2026-12-20 23:24:00 local time. It was extracted under store/packages/ByteTrim-20261220-232400/download without changing the original. Nested bundles and packages were expanded separately under inspection for read-only analysis. Windows backslashes in archive paths were normalized to directory separators during extraction; all file contents are identical to archive entries.

No generated package, manifest, icon, executable or install script was edited, repackaged, signed, executed or submitted. This audit ran on macOS arm64 with Chrome 159.0.8154.110. No actual Windows installation, Windows App Certification Kit or Partner Center package validation was performed.

## Registered identity supplied by the owner

| Field                    | Expected value                          | Result                                                            |
| ------------------------ | --------------------------------------- | ----------------------------------------------------------------- |
| Package name             | ParanjayDas.ByteTrim                    | Both bundles and every contained application match                |
| Publisher                | CN=225E8FC8-9F0F-441A-A20A-F037134FF7F7 | Both Store bundles and their contained applications match exactly |
| Publisher display name   | Paranjay Das                            | Both application manifests match                                  |
| Application display name | ByteTrim                                | Package properties and visual elements match                      |
| Store ID                 | 9P9091C5S6FL                            | Owner-supplied association; not embedded in these manifests       |
| Production URL           | https://bytetrim.pages.dev/             | All launch configurations match                                   |

Store ID is distinct from package identity and Chromium app ID. The manifests cannot independently prove the Partner Center product association. Compare these exact name/publisher values when uploading to the reserved product 9P9091C5S6FL. No account or submission was accessed during this inspection.

## Generated package inventory

| File                        | Version | Architecture        | Target device families and minimum OS                 | Role                                                         |
| --------------------------- | ------- | ------------------- | ----------------------------------------------------- | ------------------------------------------------------------ |
| ByteTrim.msixbundle         | 1.0.1.0 | neutral application | Windows.Desktop and Windows.Holographic, 10.0.19041.0 | Modern Store bundle                                          |
| ByteTrim.classic.appxbundle | 1.0.0.0 | x86 application     | Windows.Desktop, 10.0.16299.0                         | Classic Store bundle                                         |
| ByteTrim.sideload.msix      | 1.0.1.0 | neutral             | Windows.Desktop and Windows.Holographic, 10.0.19041.0 | Unsigned sideload/testing package; exclude from Store upload |

The modern bundle contains 8e387395-d056-43da-a9b4-232df36280de.appx. The classic bundle contains 5eefbe9e-c59a-45d1-baba-39b6781719f6.appx. Bundle and nested-package identities, versions, architecture, byte sizes and bundle offsets agree.

The modern package's MaxVersionTested is 10.0.19041.0. The classic package's MaxVersionTested is 10.0.18362.0. These are generated declarations, not evidence that ByteTrim was tested on those Windows versions. MaxVersionTested is not an upper supported-version ceiling. Actual Windows 10/11 and minimum-OS compatibility remain untested. See [Microsoft's TargetDeviceFamily definition](https://learn.microsoft.com/en-us/uwp/schemas/appxpackage/uapmanifestschema/element-targetdevicefamily).

The modern version is greater than the classic version, matching [PWABuilder's version-selection guidance](https://github.com/pwa-builder/pwabuilder-windows-chromium-docs/blob/master/classic-package.md). The deployed web UI remains version 1.0.0. These are separate web and Windows-wrapper versions, and no version was altered during this audit. Both package revision fields are zero.

Neutral architecture belongs to the Edge-hosted wrapper and is not proof of tested x64 or ARM64 support. The classic launcher and external pwainstaller utility are x86 PE executables. Native or emulated execution on specific Windows architectures has not been tested.

## Launch configuration and dependencies

Modern and sideload packages use uap10:HostId=PWA and depend on Microsoft.MicrosoftEdge.Stable, publisher Microsoft Corporation, minimum host package version 1.0.0.0. Their command-line fallback URL and start-url extension are https://bytetrim.pages.dev/. The command line requests standalone display mode. The app URI handler names bytetrim.pages.dev. Chromium app ID is pklamkbjabockomjgjjpagdcnmgbpmhc; it is not the Microsoft Store product ID.

The classic package runs PWALauncher/ClassicPackage.Launcher.exe with EntryPoint Windows.FullTrustApplication. Its pwa.json contains the same Chromium app ID and production appurl. It declares Microsoft.VCLibs.140.00.UWPDesktop, minimum 14.0.29231.0, with Microsoft as publisher. Dependency availability and launcher behavior require Windows validation.

install.ps1 was inspected as text. It selects ByteTrim.sideload.msix, invokes utils/pwainstaller.exe, and advertises minimum Windows 10.0.19041. The script and executables were not run. Its minimum-version check does not prove the unsigned sideload flow works on every Windows 10/11 build.

## Publisher difference in the sideload package

The sideload MSIX publisher is:

```text
CN=225E8FC8-9F0F-441A-A20A-F037134FF7F7, OID.2.25.311729368913984317654407730594956997722=1
```

This does not exactly match the registered Store publisher. The suffix is Microsoft's explicit unsigned-package marker, which separates the identity of a test package from a signed package. It is appropriate to recognize this as a sideload artifact and exclude it from the Store submission, rather than changing its manifest. See [Microsoft's unsigned MSIX documentation](https://learn.microsoft.com/en-us/windows/msix/package/unsigned-package).

## Icons and capabilities

Each application package contains 80 PNG assets, including Store logo, square icons, 16–256 pixel taskbar variants, scaled tiles, wide tiles and splash images. All 240 extracted PNGs decode successfully. Target-size dimensions match their filenames. Every manifest image reference resolves through packaged scale variants, and resources.pri is present. All 80 image assets are byte-identical across modern, classic and sideload packages. Representative 16-, 50- and 150-pixel images were visually inspected and show the original ByteTrim B mark.

Modern and sideload packages declare the restricted runFullTrust capability. The classic package declares internetClient and runFullTrust. No broadFileSystemAccess, camera, microphone or location capability is declared. These declarations do not constitute a runtime permission or security certification; browser permissions and Windows execution still need testing. Prepare an accurate restricted-capability explanation if Partner Center requests it, describing the generated Edge/PWA wrapper and classic launcher. See [Microsoft capability guidance](https://learn.microsoft.com/windows/apps/package-and-deploy/app-capability-declarations).

The modern bundle additionally declares Windows.Holographic. This is broader than the project's verified desktop scope. Review device-family availability in Partner Center and avoid claiming HoloLens support without testing. Classic Windows support, including older Edge behavior and runtime dependencies, is also unverified.

## Integrity and signatures

- The download ZIP and all five nested package/bundle archives passed ZIP CRC checks.
- All five AppxBlockMap.xml files passed SHA-256 block verification, covering 250 file records.
- Bundle payload offsets, sizes, identities and architectures agree with their manifests.
- SHA-256 checksums were recorded for the original archive and every extracted file, including nested package bytes. All 268 extracted files were rechecked and remain identical to their source archive entries.
- No AppxSignature.p7x is present in either bundle, either contained Store package, or the sideload MSIX. The packages are unsigned. This is not a signature-validation pass or a provenance guarantee. Microsoft handles Store signing for MSIX/AppX distribution; no local signing was performed. See [Microsoft signing guidance](https://learn.microsoft.com/en-us/windows/msix/package/sign-msix-package-guide).
- Executable Authenticode trust was not validated using Windows tools. Windows native schema/packaging certification remains pending.

| File                        | SHA-256                                                          |
| --------------------------- | ---------------------------------------------------------------- |
| Original ByteTrim (1).zip   | 7eadd412df9722f7ea54e6517f0e1db4cb5c4cffa2dd46be7423e536dacd368a |
| ByteTrim.msixbundle         | 466e8dfc6e3cf7473ade8bce76735e2d87d733522b8a955ea17ee63e71316484 |
| ByteTrim.classic.appxbundle | 10502f6ee18ae50a785084adfb3639ac05797c01aee1bc2902f5420f83095abd |
| ByteTrim.sideload.msix      | 48fb72eb466df6101d878375f178661ef11385a0d96ac3f6d7c7858f47e1fa65 |

These locally computed hashes detect changes; there was no independently supplied expected download hash against which to authenticate the archive.

The project strict TypeScript check, ESLint, Prettier check, 53 unit tests and production build also passed after this inspection. No generated package contents participated in formatting.

## Fresh production service-worker and offline check

A newly created Chrome browser context began with zero service-worker registrations, zero Cache Storage entries and no controller. The live HTTPS page returned 200.

- DOMContentLoaded occurred at about 375.4 ms with no controller.
- The load event occurred at about 375.6 ms.
- registerSW.js called register('/sw.js', { scope: '/' }) at about 375.7 ms.
- Registration resolved at about 499.3 ms. The worker installed, activated and controlled the page at about 1,654.5 ms.
- Active script is https://bytetrim.pages.dev/sw.js and scope is https://bytetrim.pages.dev/.
- registerSW.js and sw.js returned 200 with JavaScript content types. The manifest returned 200. The populated Workbox cache contained 18 unique shell, PDF, worker, license and artwork URLs.
- With network access disabled in the context, a reload returned 200 from the service worker. The PDF tool's lazy module loaded while offline, and the privacy page was also accessible offline.
- No page errors, console errors, failed HTTP responses or unexpected-origin/non-GET requests were recorded in this focused check.

The complete production Playwright suite also ran again and passed all 21 tests in 44.6 seconds. Each test uses a fresh isolated browser context. It covers offline operation across all six tools, 10-image mixed-format batches with workers and fallback, individual and ZIP downloads, PDF generation/reopening, validation and resource cleanup.

PWABuilder's prior non-detection is not reproduced by these checks. Registration occurs after load and control follows asynchronously, so a checker that inspects too early can miss it. The exact cause of PWABuilder's report cannot be established without that report's detailed timing and execution logs. No service-worker or production-code change was made to satisfy the scanner.

## Exact Partner Center upload files

When the remaining validation and product details are complete, the generated Store upload artifacts are:

1. packages/ByteTrim-20261220-232400/download/ByteTrim.msixbundle
2. packages/ByteTrim-20261220-232400/download/ByteTrim.classic.appxbundle

Select these two bundle files in the Packages section of the existing ByteTrim product 9P9091C5S6FL. This is the [documented Microsoft PWABuilder submission workflow](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store). Review the classic package's untested legacy support and the modern package's device-family availability before proceeding.

Exclude ByteTrim.sideload.msix, the outer ZIP, install.ps1, utils/pwainstaller.exe, readme.html, the separately extracted inner .appx files and all inspection reports. The bundle files already contain their application payloads.

## Remaining submission blockers and gates

- Actual Windows 10/11 installation, launch, all six tools, downloads, offline restart, worker fallback, update/uninstall and package certification have not been tested. The modern Edge-hosted wrapper, classic runtime dependencies and x86/neutral architecture behavior need Windows validation.
- Confirm the selected Partner Center product's registered identity and package-version eligibility. The supplied identity matches, but no existing Store submission/version history was queried.
- Review desktop versus Holographic availability and decide whether untested classic support should be offered. Do not advertise tested support based on manifest declarations alone.
- Complete any required runFullTrust justification and the remaining Store listing, privacy, audience, age-rating, publisher/contact and certification fields. Manual screen-reader and broader PDF-viewer checks remain pending from the release report.
- Do not treat a PWABuilder detection warning as a confirmed offline failure; provide the fresh-context evidence if the check remains inconsistent. Actual Windows installed-PWA behavior is still a separate pending check.

No archive corruption, Store-bundle identity mismatch, missing icon reference or wrong launch URL was found. No package is claimed to have passed Windows installation or Store certification. Nothing was submitted.

## Saved evidence

- packages/ByteTrim-20261220-232400/archive-inventory.json records each archive and extracted-file checksum.
- packages/ByteTrim-20261220-232400/SHA256SUMS.txt contains complete SHA-256 checksums.
- packages/ByteTrim-20261220-232400/package-inspection.json records manifests, capabilities, targets, icons and block maps.
- packages/ByteTrim-20261220-232400/final-integrity.json records bundle consistency and unchanged files.
- packages/ByteTrim-20261220-232400/service-worker-audit.json records the new-context registration timeline, live worker source, response headers and offline result.

Generated package directories are excluded from Prettier to prevent future formatting commands from rewriting extracted payloads. No application source or production deployment was changed.
