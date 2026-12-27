import {
  EncryptedPDFError,
  PDFDocument,
  PageSizes,
  clip,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
} from 'pdf-lib'
import { exportPrefix, pdfLimits, productName } from '../../app/platform'
import { formatBytes } from '../../lib/files'
import type { Dimensions } from '../../types/image'
import { uniqueOutputName } from '../images/batchQueue'

export { pdfLimits }
export interface PdfSource {
  id: string
  file: File
  pages: number
}
export interface PdfOutput {
  name: string
  blob: Blob
  pages: number
}

export function checkInputLimits(files: File[], pages = 0) {
  if (files.length > pdfLimits.files) throw new Error(`Choose up to ${pdfLimits.files} files.`)
  if (files.reduce((sum, file) => sum + file.size, 0) > pdfLimits.inputBytes) {
    throw new Error(
      `Total input exceeds ${formatBytes(pdfLimits.inputBytes)}. Remove files and try again.`,
    )
  }
  if (pages > pdfLimits.pages) throw new Error(`Use up to ${pdfLimits.pages} pages in total.`)
}

export async function yieldPdf(signal?: AbortSignal) {
  signal?.throwIfAborted()
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}

export async function loadPdf(file: File, signal?: AbortSignal) {
  if (!file.size) throw new Error('This file is empty.')
  if (file.size > pdfLimits.fileBytes)
    throw new Error(`Choose a PDF no larger than ${formatBytes(pdfLimits.fileBytes)}.`)
  if (
    !new TextDecoder()
      .decode(await file.slice(0, 8).arrayBuffer())
      .match(/^%PDF-1\.[0-9]|^%PDF-2\.0/)
  ) {
    throw new Error('Choose a PDF document. Its contents must have a PDF header.')
  }
  await yieldPdf(signal)
  try {
    const pdf = await PDFDocument.load(await file.arrayBuffer(), {
      updateMetadata: false,
      throwOnInvalidObject: true,
    })
    signal?.throwIfAborted()
    if (pdf.isEncrypted)
      throw new Error('Encrypted PDFs are unsupported. Choose an unprotected document.')
    const pages = pdf.getPageCount()
    if (!pages) throw new Error('This PDF contains no pages.')
    checkInputLimits([file], pages)
    // Resolve page boxes now so broken page trees are rejected during validation.
    pdf.getPages().forEach((page) => {
      const { width, height } = page.getSize()
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error('This PDF contains unsupported page dimensions.')
      }
    })
    return pdf
  } catch (error) {
    signal?.throwIfAborted()
    if (
      error instanceof EncryptedPDFError ||
      (error instanceof Error && /Input document.*is encrypted/i.test(error.message))
    ) {
      throw new Error('Encrypted PDFs are unsupported. Choose an unprotected document.', {
        cause: error,
      })
    }
    if (error instanceof Error && /up to|no pages|dimensions|Encrypted/.test(error.message))
      throw error
    throw new Error('This PDF is corrupted or unsupported. Try another document.', { cause: error })
  }
}

export function pdfFilename(value: string, fallback = exportPrefix) {
  const stem =
    value
      .trim()
      .replace(/\.pdf$/i, '')
      .replace(/[<>:"/\\|?*]/g, '_')
      .split('')
      .filter((character) => character.charCodeAt(0) >= 32)
      .join('')
      .replace(/[. ]+$/g, '')
      .slice(0, 120) || fallback
  const safe = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem) ? `_${stem}` : stem
  return `${safe}.pdf`
}

export function parsePageRanges(expression: string, total: number) {
  if (!Number.isSafeInteger(total) || total < 1 || total > pdfLimits.pages)
    throw new Error('Choose a document with 1 to 300 pages.')
  if (!expression.trim()) throw new Error('Enter at least one page or page range.')
  const selected = new Set<number>()
  for (const token of expression.split(',')) {
    const match = /^\s*([1-9]\d*)\s*(?:-\s*([1-9]\d*)\s*)?$/.exec(token)
    if (!match) throw new Error('Use pages and ranges such as 1-3,7,10-12.')
    const start = Number(match[1])
    const end = Number(match[2] ?? match[1])
    if (start > end) throw new Error('Page ranges must run from a lower page to a higher page.')
    if (start > total || end > total)
      throw new Error(`Page numbers must be between 1 and ${total}.`)
    for (let page = start; page <= end; page++) selected.add(page - 1)
  }
  // Each page appears once, in document order.
  return [...selected].sort((a, b) => a - b)
}

export type SplitMode = 'ranges' | 'pages' | 'interval'
export function splitGroups(mode: SplitMode, expression: string, interval: number, pages: number) {
  if (mode === 'ranges') return [parsePageRanges(expression, pages)]
  const size = mode === 'pages' ? 1 : interval
  if (!Number.isSafeInteger(size) || size < 1 || size > pages) {
    throw new Error(`Enter an interval from 1 to ${pages} whole pages.`)
  }
  return Array.from({ length: Math.ceil(pages / size) }, (_, group) =>
    Array.from(
      { length: Math.min(size, pages - group * size) },
      (_, index) => group * size + index,
    ),
  )
}

export async function serializePdf(
  pdf: PDFDocument,
  name: string,
  signal?: AbortSignal,
): Promise<PdfOutput> {
  await yieldPdf(signal)
  pdf.setProducer(productName)
  pdf.setCreator(productName)
  const bytes = await pdf.save({ objectsPerTick: 25, addDefaultPage: false })
  signal?.throwIfAborted()
  if (bytes.byteLength > pdfLimits.outputBytes)
    throw new Error(`Output exceeds ${formatBytes(pdfLimits.outputBytes)}. Process fewer pages.`)
  return {
    name: pdfFilename(name),
    blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
    pages: pdf.getPageCount(),
  }
}

export async function extractPages(
  source: PDFDocument,
  indices: number[],
  name: string,
  signal?: AbortSignal,
) {
  if (
    !indices.length ||
    indices.some((index) => !Number.isInteger(index) || index < 0 || index >= source.getPageCount())
  ) {
    throw new Error('Choose valid pages from this document.')
  }
  checkInputLimits([], indices.length)
  const output = await PDFDocument.create()
  for (const index of indices) {
    await yieldPdf(signal)
    const [page] = await output.copyPages(source, [index])
    output.addPage(page!)
  }
  return serializePdf(output, name, signal)
}

export async function mergePdfs(sources: PdfSource[], name: string, signal?: AbortSignal) {
  if (!sources.length) throw new Error('Add at least one PDF.')
  checkInputLimits(
    sources.map((source) => source.file),
    sources.reduce((sum, source) => sum + source.pages, 0),
  )
  const output = await PDFDocument.create()
  for (const source of sources) {
    const pdf = await loadPdf(source.file, signal)
    if (pdf.getPageCount() !== source.pages)
      throw new Error('The source page count has changed. Add the file again.')
    for (const index of pdf.getPageIndices()) {
      await yieldPdf(signal)
      const [page] = await output.copyPages(pdf, [index])
      output.addPage(page!)
    }
  }
  return serializePdf(output, name, signal)
}

export async function splitPdf(
  file: File,
  mode: SplitMode,
  expression: string,
  interval: number,
  name: string,
  signal?: AbortSignal,
) {
  const pdf = await loadPdf(file, signal)
  const groups = splitGroups(mode, expression, interval, pdf.getPageCount())
  const outputs: PdfOutput[] = []
  const names = new Set<string>()
  let retained = 0
  for (const group of groups) {
    const suffix = groups.length > 1 ? `-${group[0]! + 1}-${group.at(-1)! + 1}` : ''
    const filename = uniqueOutputName(
      pdfFilename(name).slice(0, -4).slice(0, 100) + suffix + '.pdf',
      names,
    )
    const output = await extractPages(pdf, group, filename, signal)
    retained += output.blob.size
    if (retained > pdfLimits.outputBytes)
      throw new Error(
        `Combined outputs exceed ${formatBytes(pdfLimits.outputBytes)}. Extract fewer pages.`,
      )
    outputs.push(output)
  }
  return outputs
}

export interface ImagePdfOptions {
  paper: 'a4' | 'letter' | 'original'
  orientation: 'portrait' | 'landscape'
  margin: number
  fit: 'fit' | 'fill'
  background: string
}
export function imagePageLayout(image: Dimensions, options: ImagePdfOptions) {
  if (!Number.isFinite(options.margin) || options.margin < 0 || options.margin > 100) {
    throw new Error('Enter a margin from 0 to 100 mm.')
  }
  const margin = (options.margin * 72) / 25.4
  const base =
    options.paper === 'original'
      ? [(image.width * 72) / 96 + margin * 2, (image.height * 72) / 96 + margin * 2]
      : options.paper === 'a4'
        ? PageSizes.A4
        : PageSizes.Letter
  const short = Math.min(base[0]!, base[1]!)
  const long = Math.max(base[0]!, base[1]!)
  const [width, height] = options.orientation === 'portrait' ? [short, long] : [long, short]
  const area = { width: width - 2 * margin, height: height - 2 * margin }
  if (area.width <= 0 || area.height <= 0)
    throw new Error('Margins leave no room for the image. Use smaller margins.')
  const scale = (options.fit === 'fill' ? Math.max : Math.min)(
    area.width / image.width,
    area.height / image.height,
  )
  const draw = { width: image.width * scale, height: image.height * scale }
  return {
    width,
    height,
    margin,
    area,
    draw,
    x: (width - draw.width) / 2,
    y: (height - draw.height) / 2,
  }
}

// The provider normalizes EXIF orientation and converts WebP through the shared image engine.
export async function imagesToPdf(
  files: File[],
  options: ImagePdfOptions,
  name: string,
  prepare: (
    file: File,
    signal?: AbortSignal,
  ) => Promise<{ blob: Blob; width: number; height: number }>,
  signal?: AbortSignal,
) {
  if (!files.length) throw new Error('Add at least one image.')
  checkInputLimits(files, files.length)
  if (!/^#[0-9a-f]{6}$/i.test(options.background))
    throw new Error('Choose a valid background color.')
  const channels = [1, 3, 5].map(
    (offset) => parseInt(options.background.slice(offset, offset + 2), 16) / 255,
  )
  const output = await PDFDocument.create()
  let pixels = 0
  for (const file of files) {
    await yieldPdf(signal)
    const prepared = await prepare(file, signal)
    pixels += prepared.width * prepared.height
    if (pixels > pdfLimits.imagePixels)
      throw new Error(
        `Use up to ${pdfLimits.imagePixels / 1_000_000} megapixels of images in one PDF.`,
      )
    const bytes = await prepared.blob.arrayBuffer()
    const image =
      prepared.blob.type === 'image/jpeg'
        ? await output.embedJpg(bytes)
        : await output.embedPng(bytes)
    const layout = imagePageLayout(prepared, options)
    const page = output.addPage([layout.width, layout.height])
    page.drawRectangle({
      x: 0,
      y: 0,
      width: layout.width,
      height: layout.height,
      color: rgb(channels[0]!, channels[1]!, channels[2]!),
    })
    page.pushOperators(
      pushGraphicsState(),
      rectangle(layout.margin, layout.margin, layout.area.width, layout.area.height),
      clip(),
      endPath(),
    )
    page.drawImage(image, { x: layout.x, y: layout.y, ...layout.draw })
    page.pushOperators(popGraphicsState())
  }
  return serializePdf(output, name, signal)
}
