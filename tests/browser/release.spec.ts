import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import packageInfo from '../../package.json' with { type: 'json' }

test('settings clear only app preferences after confirmation and preserve offline assets', async ({
  page,
  context,
}) => {
  await page.goto('/#/settings')
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('dark')
  await page.evaluate(() => localStorage.setItem('unrelated-key', 'keep'))
  await page.getByRole('button', { name: 'Clear saved preferences' }).click()
  const dialog = page.getByRole('dialog', { name: 'Clear saved preferences?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Keep preferences' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('pixelpress-theme'))).toBe('dark')
  await page.getByRole('button', { name: 'Clear saved preferences' }).click()
  await dialog.getByRole('button', { name: 'Clear preferences', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Theme preference' })).toHaveValue('system')
  expect(await page.evaluate(() => localStorage.getItem('pixelpress-theme'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('unrelated-key'))).toBe('keep')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  await expect(page.getByText(`Version ${packageInfo.version}`, { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Read the privacy policy' }).click()
  await expect(page.getByRole('heading', { name: 'Privacy policy', exact: true })).toBeFocused()
})

test('mobile PDF settings precede results and safety warnings stay visible before processing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const pdf = await PDFDocument.create()
  pdf.addPage([300, 400])
  await page.goto('/#/merge-pdf')
  await expect(page.getByText(/Password-protected PDFs are unsupported/)).toBeVisible()
  await expect(page.getByText(/does not sanitize or securely redact/)).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdf.save()),
  })
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Download PDF' })).toBeVisible()
  const settings = await page.locator('.pdf-settings-panel').boundingBox()
  const output = await page.locator('.pdf-output-panel').boundingBox()
  expect(settings!.y).toBeLessThan(output!.y)
  expect(
    await page
      .locator('.pdf-settings-panel')
      .evaluate((element) =>
        Boolean(
          element.compareDocumentPosition(document.querySelector('.pdf-output-panel')!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ),
  ).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('single-image comparison fits two previews across mobile and batch has one process action', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/convert')
  const bytes = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 200
    canvas.getContext('2d')!.fillRect(20, 20, 100, 100)
    return canvas.toDataURL().split(',')[1]!
  })
  const buffer = Buffer.from(bytes, 'base64')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer })
  await page.getByRole('button', { name: 'Convert image', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Processed image preview' })).toBeVisible()
  const [first, second] = await page.locator('.preview-pair figure').all()
  const a = await first!.boundingBox()
  const b = await second!.boundingBox()
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(1)
  await page.locator('input[type=file]').setInputFiles([
    { name: 'second.png', mimeType: 'image/png', buffer },
    { name: 'third.png', mimeType: 'image/png', buffer },
  ])
  await expect(page.getByRole('region', { name: 'Batch queue' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Process all', exact: true })).toHaveCount(1)
  const settings = await page.locator('.image-settings-panel').boundingBox()
  const queue = await page.getByRole('region', { name: 'Batch queue' }).boundingBox()
  expect(settings!.y).toBeLessThan(queue!.y)
  expect(
    await page
      .locator('.image-settings-panel')
      .evaluate((element) =>
        Boolean(
          element.compareDocumentPosition(document.querySelector('.batch-panel')!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ),
  ).toBe(true)
})

test('navigation discards pending worker and PDF results without console errors', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/#/merge-pdf')
  const pdf = await PDFDocument.create()
  for (let index = 0; index < 150; index++) pdf.addPage([200, 300])
  await page.locator('input[type=file]').setInputFiles({
    name: 'many.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdf.save()),
  })
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click()
  await page.getByRole('link', { name: 'Image Converter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Image Converter', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Merge PDF', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Merge PDFs', exact: true })).toBeDisabled()
  await page.getByRole('link', { name: 'Image Compressor', exact: true }).click()
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4000
    canvas.height = 3000
    canvas.getContext('2d')!.fillRect(0, 0, 4000, 3000)
    return canvas.toDataURL().split(',')[1]!
  })
  await page.locator('input[type=file]').setInputFiles({
    name: 'large.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  })
  await page.getByRole('button', { name: 'Compress image', exact: true }).click()
  await page.getByRole('link', { name: 'Image Converter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Image Converter', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Download JPEG', exact: true })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('reduced-motion preference suppresses decorative movement and keyboard focus stays visible', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to workspace' })
  await expect(skip).toBeFocused()
  expect(await skip.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')
  const duration = await skip.evaluate((element) =>
    parseFloat(getComputedStyle(element).transitionDuration),
  )
  expect(duration).toBeLessThanOrEqual(0.00001)
})
