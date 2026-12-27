import { expect, test } from '@playwright/test'
import packageInfo from '../../package.json' with { type: 'json' }

test('ByteTrim branding preserves legacy theme preferences, manifest identity and offline access', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('branding-test-seeded')) {
      localStorage.setItem('pixelpress-theme', 'dark')
      localStorage.setItem('unrelated-preference', 'preserved')
      localStorage.setItem('branding-test-seeded', 'true')
    }
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'ByteTrim home' })).toBeVisible()
  await expect(page).toHaveTitle('Image Compressor · ByteTrim')
  await expect(page.getByRole('combobox', { name: 'Theme', exact: true })).toHaveValue('dark')
  const manifest = await page.evaluate(async () => {
    const response = await fetch('/manifest.webmanifest')
    if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`)
    return response.json()
  })
  expect(manifest).toMatchObject({
    name: 'ByteTrim',
    short_name: 'ByteTrim',
    id: '/',
    scope: '/',
    start_url: '/',
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  for (const path of ['/NOTICE.txt', '/THIRD_PARTY_LICENSES.md']) {
    const notice = await page.evaluate(async (path) => {
      const response = await fetch(path)
      return { status: response.status, text: await response.text() }
    }, path)
    expect(notice.status).toBe(200)
    expect(notice.text).toContain('MIT')
  }
  await expect(page.getByRole('link', { name: 'ByteTrim home' })).toBeVisible()
  await page.getByRole('link', { name: 'Settings and help', exact: true }).click()
  await expect(page.getByText(`Version ${packageInfo.version}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Theme preference' })).toHaveValue('dark')
  expect(await page.evaluate(() => localStorage.getItem('unrelated-preference'))).toBe('preserved')
  await expect(page.locator('body')).not.toContainText('PixelPress')
  await page.getByRole('link', { name: 'Read the privacy policy' }).click()
  await expect(page.getByRole('heading', { name: 'Privacy policy', exact: true })).toBeVisible()
  await expect(page.locator('main')).toContainText('ByteTrim')
})
