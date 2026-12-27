import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.powerpdf.editor',
  appName: 'Power PDF & Image Editor',
  webDir: 'dist-android',
  loggingBehavior: 'none',
  android: {
    minWebViewVersion: 111,
    resolveServiceWorkerRequests: false,
  },
  plugins: { SystemBars: { insetsHandling: 'native' } },
  server: { errorPath: 'android-webview.html' },
}

export default config
