import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { expect, test, type Page } from '@playwright/test'

async function mixedFiles(page: Page, count = 10, width = 1200) {
  const samples = await page.evaluate((width) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = Math.round((width * 2) / 3)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#7c93ce'
    ctx.fillRect(20, 20, width - 40, canvas.height - 40)
    ctx.fillStyle = '#efbd75'
    ctx.fillRect(40, 50, width / 3, canvas.height / 3)
    return ['image/png', 'image/jpeg', 'image/webp'].map((type) => ({
      type,
      data: canvas.toDataURL(type).split(',')[1]!,
    }))
  }, width)
  return Array.from({ length: count }, (_, index) => {
    const sample = samples[index % samples.length]!
    return {
      name: `photo-${index}.${['png', 'jpg', 'webp'][index % 3]}`,
      mimeType: sample.type,
      buffer: Buffer.from(sample.data, 'base64'),
    }
  })
}

for (const fallback of [false, true]) {
  test(`offline mixed batch compression, resizing, conversion and ZIP (${fallback ? 'fallback' : 'worker'})`, async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000)
    if (fallback)
      await page.addInitScript(() => Object.defineProperty(window, 'Worker', { value: undefined }))
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await context.setOffline(true)
    expect((await page.reload())?.fromServiceWorker()).toBe(true)
    let workers = 0
    page.on('worker', () => workers++)
    for (const route of ['compress', 'resize', 'convert']) {
      await page.goto('/#/' + route)
      await expect(page.getByRole('heading', { level: 1 })).toContainText(
        route === 'compress' ? 'Compressor' : route === 'resize' ? 'Resizer' : 'Converter',
      )
      const files = await mixedFiles(page)
      const invalid = { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') }
      await page.locator('input[type=file]').setInputFiles([...files, invalid, files[0]!])
      await expect(page.getByText(/Duplicate skipped/)).toBeVisible()
      const queue = page.getByRole('region', { name: 'Batch queue' })
      await expect(queue.getByRole('listitem')).toHaveCount(11)
      if (route === 'resize') {
        await page.getByRole('radio', { name: 'Percentage' }).check()
        await page.getByRole('spinbutton', { name: 'Scale (%)' }).fill('50')
      }
      const started = Date.now()
      await queue.getByRole('button', { name: 'Process all', exact: true }).click()
      await page.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
      await expect(page.getByRole('combobox', { name: 'Theme' })).toHaveValue('dark')
      await expect(queue.getByRole('link', { name: 'Download', exact: true })).toHaveCount(10, {
        timeout: 30_000,
      })
      console.log(
        `${route} ${fallback ? 'fallback' : 'worker'}: ${Date.now() - started} ms for 10 images including UI theme interaction`,
      )
      await expect(queue.getByText(/10 completed · 1 failed · 0 remaining/)).toBeVisible()
      await expect(queue.getByRole('button', { name: 'Process all', exact: true })).toBeDisabled()
      await expect(queue.getByRole('button', { name: 'Retry failed', exact: true })).toBeDisabled()
      await queue.getByRole('button', { name: 'Create ZIP' }).click()
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        queue.getByRole('link', { name: 'Download ZIP' }).click(),
      ])
      expect(download.suggestedFilename()).toBe('bytetrim-results.zip')
      const zip = await JSZip.loadAsync(await readFile(await download.path()))
      expect(Object.keys(zip.files)).toHaveLength(10)
      expect(
        Object.keys(zip.files).every((name) =>
          name.endsWith(route === 'compress' ? '.jpg' : '.png'),
        ),
      ).toBe(true)
      const entry = await zip.file(Object.keys(zip.files)[0]!)!.async('uint8array')
      const dimensions = await page.evaluate(
        async (bytes) => {
          const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
          const size = [bitmap.width, bitmap.height]
          bitmap.close()
          return size
        },
        [...entry],
      )
      expect(dimensions).toEqual(route === 'resize' ? [600, 400] : [1200, 800])
    }
    expect(workers > 0).toBe(!fallback)
    expect(errors).toEqual([])
  })
}

test('batch cancel, remove, retry and filename collisions', async ({ page }) => {
  await page.goto('/#/convert')
  const files = await mixedFiles(page, 10, 2400)
  files[0]!.name = 'same.png'
  files[1]!.name = 'same.jpg'
  await page.locator('input[type=file]').setInputFiles(files)
  const queue = page.getByRole('region', { name: 'Batch queue' })
  await expect(queue.getByRole('listitem')).toHaveCount(10)
  await queue.getByRole('button', { name: 'Process all', exact: true }).click()
  await queue.getByRole('button', { name: 'Cancel processing' }).click()
  await expect(queue.getByText(/cancelled/).first()).toContainText(/cancelled/)
  await queue.getByRole('button', { name: 'Remove same.png' }).click()
  await expect(queue.getByRole('listitem')).toHaveCount(9)
  await queue.getByRole('button', { name: 'Process all', exact: true }).click()
  await expect(queue.getByRole('link', { name: 'Download', exact: true })).toHaveCount(9)
  await expect(
    queue.getByRole('listitem').filter({ hasText: 'same.jpg' }).getByRole('link'),
  ).toHaveAttribute('download', /same-converted/)
  await queue.getByRole('button', { name: 'Clear queue' }).click()
  await expect(queue).toHaveCount(0)
})

test('retries a transient worker failure and falls back when worker canvas is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = Worker
    let failed = false
    class TestWorker extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const wrapper = URL.createObjectURL(
          new Blob(
            [
              `globalThis.OffscreenCanvas = undefined; const pending=[]; self.onmessage=e=>pending.push(e); import(${JSON.stringify(String(url))}).then(()=>{for(const event of pending)self.onmessage(event)});`,
            ],
            { type: 'text/javascript' },
          ),
        )
        super(wrapper, options)
        this.addEventListener('message', () => URL.revokeObjectURL(wrapper), { once: true })
      }
      override postMessage(message: unknown) {
        const request = message as { id: string; file: File }
        if (!failed && request.file.name === 'photo-0.png') {
          failed = true
          window.setTimeout(
            () =>
              this.onmessage?.(
                new MessageEvent('message', {
                  data: { id: request.id, error: 'Temporary worker failure.', fallback: false },
                }),
              ),
            10,
          )
        } else {
          super.postMessage(message)
        }
      }
    }
    Object.defineProperty(window, 'Worker', { value: TestWorker })
  })
  await page.goto('/#/convert')
  await page.locator('input[type=file]').setInputFiles(await mixedFiles(page, 3))
  const queue = page.getByRole('region', { name: 'Batch queue' })
  await queue.getByRole('button', { name: 'Process all', exact: true }).click()
  await expect(queue.getByText(/2 completed · 1 failed · 0 remaining/)).toBeVisible()
  await queue.getByRole('button', { name: 'Retry failed' }).click()
  await expect(queue.getByText(/3 completed · 0 failed · 0 remaining/)).toBeVisible()
})
