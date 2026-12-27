# Power PDF & Image Editor — Phase 2A Windows setup

2026-12-27 · `android/development`

This phase prepares the Windows toolchain for Capacitor 8 and verifies the existing React and TypeScript app. The next phase will generate the Android project and Gradle wrapper.

## Verified toolchain

| Component            | Result                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Android Studio       | Installed Quail 3 **2026.1.3**, build `AI-261.26222.65.2613.15948027`. Capacitor 8 requires **2025.2.1** or later. Quail 3 supports AGP 8.13.                                                                                                                                  |
| JDK                  | Temurin **21.0.13.1** selected for `JAVA_HOME`, `java`, and `javac`. The existing Java 17 and Java 8 installs were preserved.                                                                                                                                                  |
| Node, npm and Git    | Node **24.16.0**, npm **11.17.0**, Git **2.55.0.windows.5**.                                                                                                                                                                                                                   |
| Capacitor and Gradle | Use **Capacitor 8.7.2** for `@capacitor/core`, `@capacitor/android` and `@capacitor/cli`. The matching template pins **Gradle 8.14.3** and **AGP 8.13.0**. The Capacitor Android library compiles with Java 21. Project package and wrapper initialization belong to Phase 2B. |
| SDK target           | The template specifies **compile and target SDK 36**. AGP 8.13 uses **Build Tools 35.0.0** by default. The package plan uses stable-channel revisions.                                                                                                                         |

[Capacitor 8 prerequisites](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [Capacitor 8.7.2 template](https://github.com/ionic-team/capacitor/tree/8.7.2/android-template), [Capacitor Java compile settings](https://github.com/ionic-team/capacitor/blob/8.7.2/android/capacitor/build.gradle), [Android Studio releases](https://plugins.jetbrains.com/docs/intellij/android-studio-releases-list.html), [Studio and AGP compatibility](https://developer.android.com/studio/releases), [AGP 8.13 defaults](https://developer.android.com/build/releases/agp-8-13-0-release-notes), [Gradle Java compatibility](https://docs.gradle.org/current/userguide/compatibility.html)

## Windows configuration

The values below are set at Windows user scope. The SDK, Gradle and Android tool state directories are on the project volume. The existing machine-level Java 21 `PATH` entry already precedes Java 8, and the user-level `JAVA_HOME` now selects the same Java 21 installation. Existing shells and IDE processes may need a restart to pick up the new user environment.

| Setting             | Purpose                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `JAVA_HOME`         | Installed Temurin 21 JDK root.                                                                                                          |
| `ANDROID_HOME`      | Local SDK root. This replaces the need to set the deprecated `ANDROID_SDK_ROOT`.                                                        |
| `GRADLE_USER_HOME`  | Separate directory for the future wrapper distribution, Gradle downloads and caches.                                                    |
| `ANDROID_USER_HOME` | Separate directory for Android CLI user state.                                                                                          |
| User `PATH`         | Adds the SDK's `platform-tools` and `cmdline-tools\latest\bin` directories. The existing entries and registry value type are preserved. |

The npm cache and temporary directories used for this validation were redirected at process scope. The default Windows temporary directory and the existing npm cache remain available to other projects. [Android environment variables](https://developer.android.com/tools/variables), [Gradle user home](https://docs.gradle.org/current/userguide/directory_layout.html)

After opening Android Studio, confirm **Settings → Languages & Frameworks → Android SDK** displays the same path as `$env:ANDROID_HOME`. If needed, select the prepared SDK directory. Once the Android project exists, select the JDK from `$env:JAVA_HOME` under **Build Tools → Gradle → Gradle JDK**, and verify Gradle uses it with `gradlew.bat --version`. [SDK Manager](https://developer.android.com/studio/intro/update#sdk-manager), [Gradle JDK selection](https://developer.android.com/build/jdks)

## SDK installation and license status

The owner approved installation and accepted Google's SDK agreement. The installed packages are below. The required `android-sdk-license` was recorded under the SDK root. [Android repository metadata](https://dl.google.com/android/repository/repository2-3.xml), [SDK Manager reference](https://developer.android.com/tools/sdkmanager), [SDK agreement](https://developer.android.com/studio/terms)

| Component                      | Installed version and check                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| Android SDK Platform           | **36, revision 2**. `android.jar` is present.                                                |
| Android SDK Build Tools        | **35.0.0**. `aapt2 version` returned `2.19-11948202`.                                        |
| Android SDK Platform Tools     | **37.0.3**, build `16887417`. `adb version` returned **1.0.41**.                             |
| Android SDK Command-line Tools | **24.0**. `sdkmanager --version` ran and reported its Android CLI backend, **1.1.17205650**. |

The CLI backend and its runtime are under `ANDROID_USER_HOME` on the project volume. `sdkmanager --list_installed` resolved the SDK through `ANDROID_HOME`. `adb devices -l` started the local server successfully and listed zero devices. The server was stopped after the check. The SDK contains the approved packages and excludes emulator images, the emulator, the NDK and CMake. The first device build awaits a USB-authorized phone and the Phase 2B project and wrapper. [Android CLI SDK commands](https://developer.android.com/tools/agents/android-cli/commands/sdk), [ADB command reference](https://developer.android.com/tools/adb)

The prepared directories contain **751.11 MiB** of file data. The SDK uses **419.25 MiB**, Android CLI state and runtime use **257.93 MiB**, and validation scratch and npm cache use **73.93 MiB**. The Gradle home is empty until the wrapper first runs. At handoff the system volume had **7.96 GiB** free and the project volume had **155.19 GiB** free.

## Connect a physical Android phone

1. Open **Settings → About phone** and tap **Build number** seven times. The vendor may place **Build number** under **Software information**. Open **Developer options** and enable **USB debugging**.
2. Connect the unlocked phone with a data-capable USB cable. Accept the USB debugging authorization prompt on the phone for this laptop.
3. In a fresh PowerShell window, run `adb version` and `adb devices -l`. A row marked `device` indicates authorization. For `unauthorized`, unlock the phone and accept the prompt. For an empty list, try a different data cable or USB port, check the phone's USB mode, and inspect Device Manager. Some phones require their OEM ADB driver. Request approval before installing a Windows driver. [Physical-device setup](https://developer.android.com/studio/run/device), [Windows OEM drivers](https://developer.android.com/studio/run/oem-usb), [ADB command reference](https://developer.android.com/tools/adb)

## Windows compatibility and validation

- Prettier now uses `endOfLine: auto` from the repository configuration. This follows each file's existing newline style, so the standard `npm run format:check` works with a Windows CRLF checkout. The setting required one configuration edit. [Prettier options](https://prettier.io/docs/options#end-of-line)
- Playwright's offline image test observes the entire browser context. An Edge diagnostic attributed the extra GET requests to the `edge://downloads-hub/` frame. The test now excludes only `edge:` GET subresources from that frame. All external origins and non-GET requests still fail the assertion. Service-worker and app navigation requests remain covered. The targeted Edge test passed. [Playwright request attribution](https://playwright.dev/docs/api/class-request#request-frame)

| Check                                        | Result                                                                                                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --prefer-offline`                    | Passed from the existing lockfile. Installed 481 packages.                                                                                                |
| `npm run typecheck` and `npm run lint`       | Passed.                                                                                                                                                   |
| `npm test`                                   | **53 passed** across 5 Vitest files.                                                                                                                      |
| `npm run format:check`                       | Passed after formatting this report.                                                                                                                      |
| `npm run build`                              | Passed. Workbox generated a service worker with 22 precache entries.                                                                                      |
| `npm run test:browser`, Chrome 159.0.8154.59 | **21/21 passed** on the local production preview in 40.9 seconds.                                                                                         |
| `npm run test:browser`, Edge 159.0.4402.78   | **21/21 passed** on the local production preview in 1.1 minutes. Both browser runs covered all six tools offline.                                         |
| npm audit                                    | `--omit=dev` reported zero findings. Full audit reported four moderate build-time findings in `glob`, `minimatch`, `vite-plugin-pwa` and `workbox-build`. |
