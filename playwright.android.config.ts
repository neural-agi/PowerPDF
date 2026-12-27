import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/android-browser',
  workers: 1,
  use: { channel: process.env.PLAYWRIGHT_CHANNEL, viewport: { width: 390, height: 844 } },
})
