import { defineConfig } from '@playwright/test'

const productionURL = process.env.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: './tests/browser',
  workers: 2,
  use: {
    baseURL: productionURL || 'http://127.0.0.1:4173',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  webServer: productionURL
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: false,
      },
})
