import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function fixture(
  page: Page,
  options: {
    width?: number
    height?: number
    type?: string
    noise?: boolean
  } = {},
) {
  const { width = 240, height = 160, type = 'image/png', noise = false } = options
  const dataUrl = await page.evaluate(
    ({ width, height, type, noise }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      if (noise) {
        const raster = ctx.createImageData(width, height)
        let state = 193303
        for (let i = 0; i < raster.data.length; i += 4) {
          for (let channel = 0; channel < 3; channel++) {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0
            raster.data[i + channel] = state >>> 24
          }
          raster.data[i + 3] = 255
        }
        ctx.putImageData(raster, 0, 0)
      } else {
        ctx.fillStyle = '#357acc'
        ctx.fillRect(width / 4, height / 4, width / 2, height / 2)
      }
      return canvas.toDataURL(type, 0.92)
    },
    { width, height, type, noise },
  )
  return Buffer.from(dataUrl.split(',')[1]!, 'base64')
}

async function loadImage(page: Page, options?: Parameters<typeof fixture>[1], name = 'sample.png') {
  const buffer = await fixture(page, options)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name, mimeType: options?.type ?? 'image/png', buffer })
  await expect(page.getByRole('img', { name: 'Original image preview' })).toBeVisible()
}

async function outputInfo(page: Page) {
  const link = page.getByRole('link', { name: /^Download / })
  return link.evaluate(async (anchor: HTMLAnchorElement) => {
    const blob = await (await fetch(anchor.href)).blob()
    const image = await createImageBitmap(blob)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const pixel = Array.from(ctx.getImageData(0, 0, 1, 1).data)
    const info = {
      type: blob.type,
      bytes: blob.size,
      width: image.width,
      height: image.height,
      pixel,
    }
    image.close()
    return info
  })
}

test('quality compression preserves the Phase 1 file picker, keyboard slider and JPEG download', async ({
  page,
}) => {
  await page.goto('/')
  const sample = await fixture(page, { type: 'image/jpeg' })
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to workspace' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Image Compressor' })).toBeFocused()

  const chooserPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose image' }).click()
  const chooser = await chooserPromise
  await chooser.setFiles({ name: 'photo.edit.jpg', mimeType: 'image/jpeg', buffer: sample })
  await expect(page.getByRole('button', { name: 'Replace image' })).toBeFocused()
  await expect(page.getByText(/JPEG · 240 × 160 px/)).toBeVisible()
  const quality = page.getByRole('slider', { name: 'JPEG quality' })
  await quality.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(quality).toHaveValue('79')
  await expect(page.getByText(/Estimated output:.*~/)).toBeVisible()
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expect(page.getByRole('img', { name: 'Processed image preview' })).toBeVisible()
  await expect(page.getByText('Actual output')).toBeVisible()
  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download JPEG' }).click()
  const download = await pendingDownload
  expect(download.suggestedFilename()).toBe('photo.edit-compressed.jpg')
  expect([...(await readFile(await download.path())).subarray(0, 3)]).toEqual([255, 216, 255])
  await quality.fill('30')
  await expect(page.getByRole('link', { name: 'Download JPEG' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(quality).toHaveValue('80')
  await expect(page.getByRole('img', { name: 'Original image preview' })).toBeVisible()
})

test('target mode tests exact bytes and can reduce dimensions only when requested', async ({
  page,
}) => {
  await page.goto('/#/compress')
  await loadImage(page, { width: 900, height: 600, noise: true })
  await page.getByRole('radio', { name: 'Target file size' }).check()
  await page.getByRole('button', { name: '50 KB', exact: true }).click()
  await expect(page.getByRole('spinbutton', { name: 'Maximum file size' })).toHaveValue('50')
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expect(page.getByText('Target achieved', { exact: true })).toBeVisible()
  expect(await outputInfo(page)).toMatchObject({ width: 900, height: 600, type: 'image/jpeg' })
  expect((await outputInfo(page)).bytes).toBeLessThanOrEqual(50_000)

  const target = page.getByRole('spinbutton', { name: 'Maximum file size' })
  await target.fill('4')
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expect(page.getByText('Target not achieved', { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  const oversized = await outputInfo(page)
  expect(oversized.bytes).toBeGreaterThan(4000)
  expect(oversized.width).toBe(900)

  await page.getByRole('checkbox', { name: 'Reduce dimensions if needed' }).check()
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expect(page.getByText('Target achieved', { exact: true })).toBeVisible()
  const reduced = await outputInfo(page)
  expect(reduced.bytes).toBeLessThanOrEqual(4000)
  expect(reduced.width).toBeLessThan(900)
  expect(reduced.height).toBe(Math.round((reduced.width * 600) / 900))

  await target.fill('0.001')
  await page.getByRole('button', { name: 'Compress image' }).click()
  await expect(page.getByText('Target not achieved', { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByText(/1 B limit/)).toBeVisible()
})

test('resizer supports pixel and percentage sizing, presets, and upscaling limits', async ({
  page,
}) => {
  await page.goto('/#/resize')
  await loadImage(page)
  const width = page.getByRole('spinbutton', { name: 'Width (px)' })
  const height = page.getByRole('spinbutton', { name: 'Height (px)' })
  await expect(width).toHaveValue('240')
  await expect(height).toHaveValue('160')
  await width.fill('120')
  await expect(height).toHaveValue('80')
  await page.getByRole('checkbox', { name: 'Lock aspect ratio' }).uncheck()
  await height.fill('90')
  await page.getByRole('button', { name: 'Resize image' }).click()
  await expect(page.getByRole('link', { name: 'Download PNG' })).toHaveAttribute(
    'download',
    'sample-resized.png',
  )
  expect(await outputInfo(page)).toMatchObject({ width: 120, height: 90, type: 'image/png' })

  await page.getByRole('radio', { name: 'Percentage' }).check()
  const scale = page.getByRole('spinbutton', { name: 'Scale (%)' })
  await scale.fill('125')
  await page.getByRole('button', { name: 'Resize image' }).click()
  await expect(
    page.getByRole('region', { name: 'Resize settings' }).getByRole('alert'),
  ).toContainText('Enable upscaling')
  await page.getByRole('checkbox', { name: 'Allow upscaling' }).check()
  await page.getByRole('combobox', { name: 'Output format' }).selectOption('image/webp')
  await expect(page.getByRole('slider', { name: 'WebP quality' })).toBeVisible()
  await page.getByRole('button', { name: 'Resize image' }).click()
  expect(await outputInfo(page)).toMatchObject({ width: 300, height: 200, type: 'image/webp' })

  await page.getByRole('button', { name: '640 × 480' }).click()
  await expect(width).toHaveValue('640')
  await expect(height).toHaveValue('480')
  await width.fill('8192')
  await height.fill('8192')
  await page.getByRole('button', { name: 'Resize image' }).click()
  await expect(
    page.getByRole('region', { name: 'Resize settings' }).getByRole('alert'),
  ).toContainText('32 megapixels')
})

test('converter validates bytes and preserves alpha for PNG and WebP with a configurable JPEG matte', async ({
  page,
}) => {
  await page.goto('/#/convert')
  const upload = page.locator('input[type=file]')
  const sourceError = page.getByRole('region', { name: 'Source image' }).getByRole('alert')
  await upload.setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('plain text'),
  })
  await expect(sourceError).toContainText('unsupported')
  await upload.setInputFiles({
    name: 'corrupt.png',
    mimeType: 'image/png',
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  })
  await expect(sourceError).toContainText('could not be read')
  await upload.setInputFiles({
    name: 'large.png',
    mimeType: 'image/png',
    buffer: Buffer.from([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 32, 1, 0, 0, 0, 1,
    ]),
  })
  await expect(sourceError).toContainText('8,192 pixels')
  const buffer = await fixture(page, { type: 'image/webp' })
  const transfer = await page.evaluateHandle(
    (bytes) => {
      const data = new DataTransfer()
      data.items.add(new File([new Uint8Array(bytes)], 'picture.jpg', { type: 'image/jpeg' }))
      return data
    },
    [...buffer],
  )
  await page.locator('.dropzone').dispatchEvent('drop', { dataTransfer: transfer })
  await expect(page.getByText(/WebP · 240 × 160 px/)).toBeVisible()
  await expect(page.getByText(/PNG uses lossless encoding/)).toBeVisible()
  await page.getByRole('button', { name: 'Convert image' }).click()
  expect(await outputInfo(page)).toMatchObject({
    type: 'image/png',
    width: 240,
    height: 160,
    pixel: [0, 0, 0, 0],
  })

  const format = page.getByRole('combobox', { name: 'Output format' })
  await format.selectOption('image/webp')
  await page.getByRole('button', { name: 'Convert image' }).click()
  expect(await outputInfo(page)).toMatchObject({ type: 'image/webp', pixel: [0, 0, 0, 0] })
  await expect(page.getByRole('link', { name: 'Download WebP' })).toHaveAttribute(
    'download',
    'picture-converted.webp',
  )

  await format.selectOption('image/jpeg')
  await page.getByLabel('JPEG background').fill('#ac4422')
  await page.getByRole('button', { name: 'Convert image' }).click()
  const jpeg = await outputInfo(page)
  expect(jpeg.type).toBe('image/jpeg')
  const expectedMatte = [172, 68, 34, 255]
  expectedMatte.forEach((value, channel) =>
    expect(Math.abs(jpeg.pixel[channel]! - value)).toBeLessThan(5),
  )
})

test('repeated runs reuse previews and release object URLs and bitmaps on replacement or removal', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const resourceCounts = { urls: new Set<string>(), bitmaps: new Set<ImageBitmap>() }
    Object.defineProperty(window, 'imageTestResources', { value: resourceCounts })
    const createUrl = URL.createObjectURL.bind(URL)
    const revokeUrl = URL.revokeObjectURL.bind(URL)
    const close = ImageBitmap.prototype.close
    window.createImageBitmap = new Proxy(window.createImageBitmap, {
      apply(target, thisArg, args) {
        return (Reflect.apply(target, thisArg, args) as Promise<ImageBitmap>).then((bitmap) => {
          resourceCounts.bitmaps.add(bitmap)
          return bitmap
        })
      },
    })
    URL.createObjectURL = (object) => {
      const url = createUrl(object)
      resourceCounts.urls.add(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      resourceCounts.urls.delete(url)
      revokeUrl(url)
    }
    ImageBitmap.prototype.close = function () {
      resourceCounts.bitmaps.delete(this)
      close.call(this)
    }
  })
  const counts = () =>
    page.evaluate(() => {
      const value: unknown = Reflect.get(window, 'imageTestResources')
      const resources = value as { urls: Set<string>; bitmaps: Set<ImageBitmap> }
      return { urls: resources.urls.size, bitmaps: resources.bitmaps.size }
    })
  await page.goto('/#/convert')
  await loadImage(page)
  for (let run = 0; run < 4; run++) {
    await page.getByRole('button', { name: 'Convert image' }).click()
    await expect(page.getByRole('link', { name: 'Download PNG' })).toBeVisible()
    await expect.poll(counts).toEqual({ urls: 2, bitmaps: 1 })
  }
  await loadImage(page, { width: 320, height: 120 }, 'replacement.png')
  await expect(page.getByText(/320 × 120 px/)).toBeVisible()
  await expect.poll(counts).toEqual({ urls: 1, bitmaps: 1 })
  await page.getByRole('button', { name: 'Remove image' }).click()
  await expect(page.getByRole('button', { name: 'Choose image' })).toBeFocused()
  await expect.poll(counts).toEqual({ urls: 0, bitmaps: 0 })
  await loadImage(page)
  await page.getByRole('link', { name: 'Image Compressor', exact: true }).click()
  await expect.poll(counts).toEqual({ urls: 0, bitmaps: 0 })
})

test('all three tools work after an offline reload and preserve navigation and theme', async ({
  page,
  context,
  baseURL,
}) => {
  const errors: string[] = []
  const unexpectedRequests: string[] = []
  const appOrigin = new URL(baseURL!).origin
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  context.on('request', (request) => {
    const method = request.method()
    const url = new URL(request.url())
    // Edge opens its Downloads Hub in this context when a download starts.
    if (
      method === 'GET' &&
      url.protocol === 'edge:' &&
      !request.serviceWorker() &&
      !request.isNavigationRequest() &&
      request.frame().url() === 'edge://downloads-hub/'
    ) {
      return
    }
    if (method !== 'GET' || url.origin !== appOrigin) {
      unexpectedRequests.push(`${method} ${url.href}`)
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  const response = await page.reload()
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByRole('combobox', { name: 'Theme' })).toHaveValue('dark')

  for (const tool of [
    { link: 'Image Compressor', action: 'Compress image', type: 'image/jpeg' },
    { link: 'Image Resizer', action: 'Resize image', type: 'image/png' },
    { link: 'Image Converter', action: 'Convert image', type: 'image/png' },
  ]) {
    await page.getByRole('link', { name: tool.link, exact: true }).click()
    await expect(page.getByRole('heading', { name: tool.link, exact: true })).toBeVisible()
    await loadImage(page)
    await page.getByRole('button', { name: tool.action }).click()
    expect(await outputInfo(page)).toMatchObject({ type: tool.type })
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: /^Download / }).click(),
    ])
    expect((await readFile(await download.path())).byteLength).toBeGreaterThan(0)
  }

  await page.getByRole('link', { name: 'Merge PDF', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'PDF settings', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Privacy policy', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
  await page.setViewportSize({ width: 375, height: 760 })
  await page.getByRole('link', { name: 'Image Resizer', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  expect(unexpectedRequests).toEqual([])
  expect(errors).toEqual([])
})

test('detects unavailable WebP and exports a supported alternative', async ({ page }) => {
  await page.addInitScript(() => {
    const toDataURL = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = function (type, quality) {
      return toDataURL.call(this, type === 'image/webp' ? 'image/png' : type, quality)
    }
  })

  await page.goto('/#/convert')
  const format = page.getByRole('combobox', { name: 'Output format' })
  await expect(format.getByRole('option', { name: 'WebP (unavailable)' })).toBeDisabled()
  await format.selectOption('image/jpeg')
  await loadImage(page)
  await page.getByRole('button', { name: 'Convert image' }).click()
  expect(await outputInfo(page)).toMatchObject({ type: 'image/jpeg', width: 240, height: 160 })
})
