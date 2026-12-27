import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { PDFDocument, PDFName, PDFArray, PDFRawStream, decodePDFRawStream, degrees } from 'pdf-lib'
import JSZip from 'jszip'

async function pdfFixture(name: string, sizes: [number, number][], encrypted = false) {
  const pdf = await PDFDocument.create()
  sizes.forEach((size, index) => {
    const page = pdf.addPage(size)
    page.drawText(`Synthetic page ${index + 1}`)
    if (index === 0) page.setRotation(degrees(90))
  })
  if (encrypted)
    pdf.context.trailerInfo.Encrypt = pdf.context.register(
      pdf.context.obj({ Filter: PDFName.of('Standard') }),
    )
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) }
}

async function downloadPdf(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF', exact: true }).first().click(),
  ])
  return {
    name: download.suggestedFilename(),
    pdf: await PDFDocument.load(await readFile(await download.path())),
  }
}

test('merge validates independently, preserves page ordering and dimensions, and works offline', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/#/merge-pdf')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  const first = await pdfFixture('first.pdf', [
    [200, 300],
    [400, 500],
  ])
  const second = await pdfFixture('second.pdf', [[612, 792]])
  await page
    .locator('input[type=file]')
    .setInputFiles([
      first,
      { name: 'invalid.pdf', mimeType: 'application/pdf', buffer: Buffer.from('bad') },
      second,
    ])
  const queue = page.getByRole('list', { name: 'Document queue' })
  await expect(queue.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('alert').filter({ hasText: 'invalid.pdf' })).toBeVisible()
  await expect(page.getByText(/2 files ·.*3 pages/)).toBeVisible()
  await page.getByRole('button', { name: 'Move second.pdf up' }).focus()
  await page.keyboard.press('Enter')
  await expect(queue.getByRole('listitem').first()).toContainText('second.pdf')
  await page.getByRole('textbox', { name: 'Output filename' }).fill('custom.pdf')
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click()
  const output = await downloadPdf(page)
  expect(output.name).toBe('custom.pdf')
  expect(output.pdf.getPages().map((entry) => entry.getSize())).toEqual([
    { width: 612, height: 792 },
    { width: 200, height: 300 },
    { width: 400, height: 500 },
  ])
  expect(output.pdf.getPage(0).getRotation().angle).toBe(90)
  await page.getByRole('button', { name: 'Remove second.pdf' }).click()
  await expect(queue.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear queue' }).click()
  await expect(queue).toHaveCount(0)
  expect(errors).toEqual([])
})

test('split handles ranges, individual pages, intervals, ZIP output and rejected PDFs offline', async ({
  page,
  context,
}) => {
  await page.goto('/#/split-pdf')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  const input = page.locator('input[type=file]')
  await input.setInputFiles(await pdfFixture('encrypted.pdf', [[200, 300]], true))
  await expect(page.getByRole('alert').filter({ hasText: 'Encrypted PDFs' })).toBeVisible()
  await input.setInputFiles({
    name: 'damaged.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nbroken'),
  })
  await expect(page.getByRole('alert').filter({ hasText: 'corrupted' })).toBeVisible()
  await input.setInputFiles(
    await pdfFixture('source.pdf', [
      [100, 200],
      [200, 300],
      [300, 400],
      [400, 500],
      [500, 600],
    ]),
  )
  await expect(page.getByText(/source.pdf/)).toBeVisible()
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Enter at least one' })).toBeVisible()
  const ranges = page.getByRole('textbox', { name: 'Page ranges' })
  await ranges.fill('5-2')
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'lower page' })).toBeVisible()
  await ranges.fill('1-6')
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'between 1 and 5' })).toBeVisible()
  await ranges.fill('3,1-2,2')
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  expect((await downloadPdf(page)).pdf.getPageCount()).toBe(3)

  const mode = page.getByRole('combobox', { name: 'Split mode' })
  await mode.selectOption('pages')
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(5)
  await page.getByRole('button', { name: 'Create ZIP', exact: true }).click()
  const [archive] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download ZIP' }).click(),
  ])
  expect(archive.suggestedFilename()).toBe('bytetrim-pdfs.zip')
  const zip = await JSZip.loadAsync(await readFile(await archive.path()))
  expect(Object.keys(zip.files)).toHaveLength(5)
  for (const entry of Object.values(zip.files))
    expect((await PDFDocument.load(await entry.async('uint8array'))).getPageCount()).toBe(1)

  await mode.selectOption('interval')
  await page.getByRole('spinbutton', { name: 'Pages per output' }).fill('2')
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(3)
  expect((await downloadPdf(page)).pdf.getPageCount()).toBe(2)
})

async function mixedImages(page: Page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 400
    const context = canvas.getContext('2d')!
    context.fillStyle = '#468ac4'
    context.fillRect(200, 100, 400, 200)
    return ['image/jpeg', 'image/png', 'image/webp'].map((format) => ({
      format,
      data: canvas.toDataURL(format).split(',')[1]!,
    }))
  })
  return data.map((item, index) => ({
    name: `image-${index}.${['jpg', 'png', 'webp'][index]}`,
    mimeType: item.format,
    buffer: Buffer.from(item.data, 'base64'),
  }))
}

test('mixed images generate PDFs with correct dimensions, proportional placement and transparency offline', async ({
  page,
  context,
}) => {
  await page.goto('/#/images-to-pdf')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  const files = await mixedImages(page)
  const transfer = await page.evaluateHandle(
    (items) => {
      const data = new DataTransfer()
      items.forEach((item) =>
        data.items.add(new File([new Uint8Array(item.bytes)], item.name, { type: item.type })),
      )
      return data
    },
    files.map((file) => ({ name: file.name, type: file.mimeType, bytes: [...file.buffer] })),
  )
  await page.locator('.pdf-dropzone').dispatchEvent('drop', { dataTransfer: transfer })
  await expect(page.getByRole('img', { name: 'Source image preview' })).toHaveCount(3)
  await page.getByRole('button', { name: 'Move image-2.webp up' }).click()
  await page.getByRole('combobox', { name: 'Page size' }).selectOption('letter')
  await page.getByRole('combobox', { name: 'Orientation' }).selectOption('landscape')
  await page.getByLabel('Page background').fill('#aabbcc')
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click()
  const { pdf } = await downloadPdf(page)
  expect(pdf.getPageCount()).toBe(3)
  for (const entry of pdf.getPages()) expect(entry.getSize()).toEqual({ width: 792, height: 612 })
  // PNG/WebP images retain alpha through a soft-mask image.
  const pageWithAlpha = pdf.getPage(1)
  const xobjects = pageWithAlpha.node.Resources()!.lookup(PDFName.of('XObject'))
  expect(xobjects).toBeDefined()
  const allStreams = pdf.context
    .enumerateIndirectObjects()
    .map(([, value]) => value)
    .filter((value) => value instanceof PDFRawStream)
  expect(allStreams.some((stream) => stream.dict.has(PDFName.of('SMask')))).toBe(true)
  const contents = pageWithAlpha.node.Contents()
  const stream = contents instanceof PDFArray ? pdf.context.lookup(contents.get(0)) : contents!
  const text = new TextDecoder().decode(decodePDFRawStream(stream as PDFRawStream).decode())
  // Drawing uses one scale matrix with the 2:1 source ratio.
  const matrices = [...text.matchAll(/([\d.]+) 0 0 ([\d.]+) 0 0 cm/g)]
  expect(matrices.some((match) => Math.abs(Number(match[1]) / Number(match[2]) - 2) < 0.001)).toBe(
    true,
  )

  await page.getByRole('combobox', { name: 'Page size' }).selectOption('original')
  await page.getByRole('spinbutton', { name: 'Margin (mm)' }).fill('0')
  await page.getByRole('combobox', { name: 'Image placement' }).selectOption('fill')
  await expect(page.getByText(/crops image edges/)).toBeVisible()
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click()
  const original = await downloadPdf(page)
  expect(original.pdf.getPage(0).getSize()).toEqual({ width: 600, height: 300 })
  await page.setViewportSize({ width: 375, height: 760 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('discarded PDF jobs cannot publish a late result', async ({ page }) => {
  await page.goto('/#/merge-pdf')
  await page.locator('input[type=file]').setInputFiles(
    await pdfFixture(
      'many.pdf',
      Array.from({ length: 150 }, () => [200, 300] as [number, number]),
    ),
  )
  await expect(page.getByText(/150 pages/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click()
  await page.getByRole('button', { name: 'Discard operation', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Merge PDFs', exact: true })).toBeEnabled()
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0)
})
