# Power PDF & Image Editor — Phase 2B

- **Date:** 2026-12-27
- **Branch:** `android/development`
- **Application ID:** `com.powerpdf.editor`
- **Version:** `1.0.0` (`versionCode=1`)

Phase 2B adds a locally bundled Android host for the existing React and TypeScript tools. The ByteTrim web app, PWA, Cloudflare configuration, and Microsoft Store identity remain separate and unchanged.

## Architecture and dependencies

- Capacitor Core, Android, and CLI are pinned to `8.7.2`. Capacitor App `8.1.3` handles Android back and lifecycle events. Capacitor SystemBars handles native system-bar and cutout insets. A small Java/Kotlin bridge covers document picking, URI streaming, and sharing.
- Native build versions are Gradle Wrapper `8.14.3`, Android Gradle Plugin `8.13.2`, Kotlin `2.3.21`, Temurin `21.0.13.1`, Android compile and target SDK `36`, Build Tools `35.0.0`, and minimum Android API `24`. The bundled UI requires Android System WebView `111` or later.
- `npm run android:web` builds the Android-specific `dist-android` directory. Capacitor copies this directory into the Android app. The regular web build continues to use `dist`, ByteTrim branding, and the PWA service worker. Android bundles all required app assets and libraries at the local HTTPS WebView origin and disables service-worker requests.
- The Android-only layout uses compact tool navigation and responsive content. Original vector launcher artwork is supplied as adaptive and fallback resources, with a matching native splash theme. Existing web artwork and branding remain untouched.
- Android processing caps are provisional: images up to 25 MiB, 6,144 pixels per side, and 16 MP; batches up to 15 files, 80 MiB input, and 64 MiB retained output, one job at a time; PDF jobs up to 12 files, 25 MiB per file, 50 MiB total input, 150 pages, and 64 MiB output; images-to-PDF up to 32 MP combined. These limits reduce peak memory while decoded image buffers and PDF/ZIP structures are in memory.

## Native integration

- `MainActivity` opens Android's `ACTION_OPEN_DOCUMENT` picker through WebView file inputs and returns scoped `content://` URIs. Single and multiple selection use the input's requested MIME types. No broad storage permission is needed.
- Save uses `ACTION_CREATE_DOCUMENT` and streams acknowledged chunks to the selected provider. Share uses Android's native chooser and a read-only FileProvider URI grant. Share files are staged under private cache with opaque names and expiry cleanup. A failed or cancelled operation closes its destination and attempts best-effort deletion of partial output.
- Binary WebMessage chunks are capped at 256 KiB and acknowledged sequentially. The adapter has a bounded Base64 fallback for WebViews that lack ArrayBuffer messaging. Unit tests cover both paths, picker cancellation, write errors, and abort cleanup.
- Back first closes the settings dialog, then follows WebView history, then backgrounds the activity. Theme changes and foreground lifecycle events update system-bar contrast. `adjustResize` makes room for the keyboard.

## APK and security inspection

- **Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk`
- **Size:** 4,422,974 bytes (4.22 MiB)
- **SHA-256:** `c63f10f6d28fb512f4248e1662f3ccb5e1aaeb65b4d6ab0b16661923907844c9`

`aapt2` reports package `com.powerpdf.editor`, label `Power PDF & Image Editor`, version `1.0.0`, SDK 24–36, and debug mode. `apksigner verify` passed with the standard `CN=Android Debug` RSA 2048 certificate (certificate SHA-256 `b385ccae03cfcb6ed2c4fb8da1101fb4b8b1ca724690695438e4c34d135b4c47`). The production signing key was not read or used.

The only `uses-permission` entry is AndroidX's automatically merged signature permission `com.powerpdf.editor.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. The app requests neither `INTERNET` nor broad storage access. The manifest disables backup and cleartext traffic. FileProvider is non-exported and grants temporary access only to its private `exports/` subtree. Inspection found no native `.so` libraries, so this APK has no NDK-built code.

## Build and install

Use the Phase 2A Windows environment (`JAVA_HOME` set to Temurin 21, `ANDROID_HOME` set to the Android SDK directory, and Gradle's user home on a non-system drive). From PowerShell:

```powershell
npm.cmd ci
npm.cmd run android:build
adb devices -l
adb install -r .\android\app\build\outputs\apk\debug\app-debug.apk
adb shell am start -n com.powerpdf.editor/.MainActivity
```

`npm.cmd run android:sync` rebuilds and syncs assets. `npm.cmd run android:run` syncs, installs, and launches on an attached device. The pinned wrapper downloads and runs the project Gradle version through `npm run android:build`; no system Gradle installation is needed.

## Validation results

| Check                                             | Result                                                                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `npm ci --prefer-offline`                         | Passed; 561 packages added, lockfile unchanged                                                                       |
| `npm run format:check`                            | Passed                                                                                                               |
| `npm run lint`                                    | Passed                                                                                                               |
| `npm test`                                        | 58/58 passed, including 5 Android export adapter tests and all 53 existing tests                                     |
| `npm run build`                                   | Passed; ByteTrim PWA assets and service worker generated                                                             |
| Existing Playwright suite, Chrome                 | 21/21 passed                                                                                                         |
| Existing Playwright suite, Edge                   | 21/21 passed                                                                                                         |
| `npm run android:test:browser`                    | 1/1 passed in offline synthetic WebView origin                                                                       |
| `npm run android:build`                           | Passed; Gradle `assembleDebug`, 26 seconds                                                                           |
| Runtime dependency audit (`npm audit --omit=dev`) | 0 vulnerabilities                                                                                                    |
| Full dependency audit (`npm audit`)               | 4 moderate advisories in existing `glob`, `minimatch`, and Workbox-related development dependencies; command exits 1 |
| APK signature                                     | Verified using debug certificate                                                                                     |
| APK permission/package inspection                 | Passed; no network or broad storage permission                                                                       |

The Android browser harness serves only `dist-android` assets under an offline context, checks that the Android build registers no service worker, exercises image compression, resizing and conversion, PDF merge, split and image embedding, tests malformed batch input and ZIP availability, observes image-worker startup, and checks portrait and landscape widths. It does not emulate Android's native picker or export intents. The adapter unit tests check the chunk transfer contract separately.

## Device and performance status

ADB reports version `37.0.3-16887417` and no attached devices. The owner confirmed no Android phone is available in this phase. The APK was not installed or launched on a phone. Native file selection, actual save/share intents, airplane-mode cold launch, Logcat, accessibility on Android, real system insets, and WebView worker support remain unverified on-device. No mobile memory, latency, or large-file measurements were collected. Desktop browser timings are not a substitute for phone profiling.

## Commits

- `9dfd164` — `build(android): pin Capacitor dependencies and app plugin`
- `7362b1d` — `feat(android): add offline host and scoped document integration`
- `450d12f` — `feat(android): adapt shared tools for mobile exports and navigation`
- `1106e4a` — `test(android): cover chunked exports and bundled offline tools`
- The Phase 2B documentation commit contains this report.

## Remaining blockers

- A physical Android phone is needed to verify the native picker, scoped URI reads, SAF output streams, chooser behavior, system navigation, offline cold launch, and Logcat.
- Large-file memory use and performance need profiling on a representative Android device before adjusting provisional processing caps.
- Four moderate development-tool dependency advisories remain. Runtime dependencies have no reported advisories.
- Older WebViews below version 111 are not supported and display the bundled update instructions.
