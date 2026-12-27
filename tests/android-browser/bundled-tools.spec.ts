import { resolve, sep } from 'node:path'
import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'

test('Android assets open offline and process all tools and batches', async ({ page, context }) => {
  const root = resolve('dist-android')
  const extraRequests: string[] = []
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const path = resolve(root, `.${url.pathname === '/' ? '/index.html' : url.pathname}`)
    if (url.origin !== 'https://localhost' || !path.startsWith(root + sep)) {
      extraRequests.push(url.href)
      await route.abort()
      return
    }
    await route.fulfill({ path })
  })
  await context.setOffline(true)
  const workers: string[] = []
  page.on('worker', (worker) => workers.push(worker.url()))
  await page.goto('https://localhost/')
  await expect(page).toHaveTitle(/Power PDF & Image Editor/)
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0)

  const pngUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 32
    const drawing = canvas.getContext('2d')!
    drawing.fillStyle = '#5079cc'
    drawing.fillRect(10, 4, 35, 22)
    return canvas.toDataURL('image/png')
  })
  const image = {
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngUrl.split(',')[1]!, 'base64'),
  }
  const pdfFixture = await PDFDocument.create()
  pdfFixture.addPage([300, 400])
  pdfFixture.addPage([400, 500])
  const pdf = {
    name: 'sample.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdfFixture.save()),
  }

  for (const [id, action] of [
    ['compress', 'Compress image'],
    ['resize', 'Resize image'],
    ['convert', 'Convert image'],
    ['merge-pdf', 'Merge PDFs'],
    ['split-pdf', 'Split PDF'],
    ['images-to-pdf', 'Generate PDF'],
  ] as const) {
    await page.goto(`https://localhost/#/${id}`)
    await expect(page.getByRole('button', { name: action, exact: true })).toBeVisible()
    const input = page.locator('input[type=file]')
    await input.setInputFiles(
      id === 'merge-pdf' ? [pdf, { ...pdf, name: 'second.pdf' }] : id === 'split-pdf' ? pdf : image,
    )
    if (id === 'convert')
      await page.getByRole('combobox', { name: 'Output format' }).selectOption('image/webp')
    if (id === 'split-pdf') await page.getByRole('textbox', { name: 'Page ranges' }).fill('1')
    await page.getByRole('button', { name: action, exact: true }).click()
    await expect(page.getByRole('button', { name: /^Save / }).first()).toBeEnabled()
    await expect(page.getByRole('button', { name: /^Share / }).first()).toBeEnabled()
    if (id === 'merge-pdf') await expect(page.getByText(/4 pages/).last()).toBeVisible()
    if (id === 'split-pdf' || id === 'images-to-pdf')
      await expect(page.getByText(/1 page/).last()).toBeVisible()
  }

  await page.goto('https://localhost/#/compress')
  await expect(page.getByRole('heading', { name: 'Image Compressor', exact: true })).toBeVisible()
  await page
    .locator('input[type=file]')
    .setInputFiles([
      image,
      { ...image, name: 'second.png' },
      { ...image, name: 'invalid.png', buffer: Buffer.from('bad image') },
    ])
  await page.getByRole('button', { name: 'Process all', exact: true }).click()
  await expect(page.getByText(/2 completed · 1 failed/)).toBeVisible()
  await page.getByRole('button', { name: 'Create ZIP' }).click()
  await expect(page.getByRole('button', { name: 'Share powerpdf-results.zip' })).toBeEnabled()
  expect(workers.some((url) => url.includes('image.worker'))).toBe(true)

  for (const [width, height] of [
    [320, 680],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  expect(extraRequests).toEqual([])
  expect(errors).toEqual([])
})
