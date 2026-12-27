import { describe, expect, it } from 'vitest'
import { PDFDocument, PDFName, degrees } from 'pdf-lib'
import {
  checkInputLimits,
  extractPages,
  imagePageLayout,
  loadPdf,
  mergePdfs,
  parsePageRanges,
  pdfFilename,
  pdfLimits,
  splitGroups,
  splitPdf,
} from '../features/pdf/pdfEngine'
import { createZipFiles } from '../lib/zip'
import JSZip from 'jszip'

async function fixture(sizes: number[][], encrypted = false) {
  const pdf = await PDFDocument.create()
  for (const size of sizes) pdf.addPage(size as [number, number])
  pdf.getPage(0).setRotation(degrees(90))
  pdf.setTitle('Private source title')
  if (encrypted)
    pdf.context.trailerInfo.Encrypt = pdf.context.register(
      pdf.context.obj({ Filter: PDFName.of('Standard') }),
    )
  return new File([new Uint8Array(await pdf.save())], 'source.pdf', { type: 'application/pdf' })
}
const reopen = async (blob: Blob) =>
  PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false })

describe('PDF validation', () => {
  it('reads actual file contents and page counts independently of the filename', async () => {
    const file = await fixture([
      [200, 300],
      [500, 700],
    ])
    expect((await loadPdf(new File([file], 'image.jpg'))).getPageCount()).toBe(2)
    await expect(loadPdf(new File(['plain text'], 'fake.pdf'))).rejects.toThrow(/header/)
    await expect(loadPdf(new File(['%PDF-1.7\ninvalid'], 'broken.pdf'))).rejects.toThrow(
      /corrupted/,
    )
  })

  it('rejects encrypted documents using the default pdf-lib protection check', async () => {
    await expect(loadPdf(await fixture([[200, 300]], true))).rejects.toThrow(/Encrypted PDFs/)
  })

  it('enforces file, cumulative byte, count, and page limits', async () => {
    expect(() =>
      checkInputLimits(Array.from({ length: 21 }, () => new File(['x'], 'a.pdf'))),
    ).toThrow(/20/)
    expect(() => checkInputLimits([], pdfLimits.pages + 1)).toThrow(/300/)
    expect(() => checkInputLimits([{ size: pdfLimits.inputBytes + 1 } as File])).toThrow(/100 MiB/)
    const big = { size: pdfLimits.fileBytes + 1 } as File
    await expect(loadPdf(big)).rejects.toThrow(/50 MiB/)
    await expect(
      loadPdf(await fixture(Array.from({ length: 301 }, () => [100, 200]))),
    ).rejects.toThrow(/300/)
  })
})

describe('page selection', () => {
  it('deduplicates overlapping ranges into original document order', () => {
    expect(parsePageRanges('7,1-3,2,10-12', 12)).toEqual([0, 1, 2, 6, 9, 10, 11])
  })
  it.each(['', '3-1', '0', '-1', '1.5', '1,', '1--3', '1 2', '13', '1-13', 'Infinity'])(
    'rejects %j',
    (input) => {
      expect(() => parsePageRanges(input, 12)).toThrow()
    },
  )
  it('supports individual pages and intervals with a shorter final group', () => {
    expect(splitGroups('pages', '', 0, 3)).toEqual([[0], [1], [2]])
    expect(splitGroups('interval', '', 2, 5)).toEqual([[0, 1], [2, 3], [4]])
    expect(() => splitGroups('interval', '', 1.5, 5)).toThrow()
  })
})

describe('PDF page copying and serialization', () => {
  it('preserves merge order, source dimensions and page rotation while dropping source title', async () => {
    const first = await fixture([
      [200, 300],
      [400, 500],
    ])
    const second = await fixture([[612, 792]])
    const output = await mergePdfs(
      [
        { id: 'b', file: second, pages: 1 },
        { id: 'a', file: first, pages: 2 },
      ],
      'merged',
    )
    const pdf = await reopen(output.blob)
    expect(pdf.getPages().map((page) => page.getSize())).toEqual([
      { width: 612, height: 792 },
      { width: 200, height: 300 },
      { width: 400, height: 500 },
    ])
    expect(pdf.getPage(0).getRotation().angle).toBe(90)
    expect(pdf.getTitle()).toBeUndefined()
    expect(pdf.getProducer()).toBe('ByteTrim')
    expect(pdf.getCreator()).toBe('ByteTrim')
    expect(output.blob.type).toBe('application/pdf')
  })

  it('extracts selected pages, verifies split outputs and ZIP contents', async () => {
    const file = await fixture([
      [100, 200],
      [200, 300],
      [300, 400],
    ])
    const selected = await splitPdf(file, 'ranges', '1,3', 1, 'selected.pdf')
    expect((await reopen(selected[0]!.blob)).getPageCount()).toBe(2)
    const longNames = await splitPdf(file, 'pages', '', 1, 'a'.repeat(180))
    expect(new Set(longNames.map((output) => output.name)).size).toBe(3)
    const outputs = await splitPdf(file, 'interval', '', 2, 'group')
    expect(outputs.map((output) => output.pages)).toEqual([2, 1])
    const zip = await JSZip.loadAsync(await (await createZipFiles(outputs, () => {})).arrayBuffer())
    expect(Object.keys(zip.files)).toEqual(['group-1-2.pdf', 'group-3-3.pdf'])
    for (const output of outputs) {
      const bytes = await zip.file(output.name)!.async('uint8array')
      expect((await PDFDocument.load(bytes)).getPageCount()).toBe(output.pages)
    }
    await expect(extractPages(await loadPdf(file), [3], 'bad')).rejects.toThrow(/valid pages/)
  })

  it('honors cancellation before publishing an output', async () => {
    const file = await fixture([[100, 200]])
    const controller = new AbortController()
    controller.abort()
    await expect(
      mergePdfs([{ id: 'a', file, pages: 1 }], 'discarded', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('image layout and safe filenames', () => {
  const options = {
    paper: 'a4',
    orientation: 'portrait',
    margin: 10,
    fit: 'fit',
    background: '#ffffff',
  } as const
  it('keeps aspect ratio and clips fill layouts instead of stretching', () => {
    const fit = imagePageLayout({ width: 800, height: 400 }, options)
    const fill = imagePageLayout({ width: 800, height: 400 }, { ...options, fit: 'fill' })
    expect(fit.draw.width / fit.draw.height).toBe(2)
    expect(fill.draw.width / fill.draw.height).toBe(2)
    expect(fill.draw.width).toBeGreaterThan(fill.area.width)
    expect(fit.draw.width).toBeLessThanOrEqual(fit.area.width)
  })
  it('sets Letter and original image page sizes and both orientations', () => {
    const letter = imagePageLayout(
      { width: 800, height: 400 },
      { ...options, paper: 'letter', orientation: 'landscape' },
    )
    expect([letter.width, letter.height]).toEqual([792, 612])
    const original = imagePageLayout(
      { width: 800, height: 400 },
      { ...options, paper: 'original', margin: 0, orientation: 'landscape' },
    )
    expect([original.width, original.height]).toEqual([600, 300])
    expect(() =>
      imagePageLayout({ width: 100, height: 100 }, { ...options, paper: 'letter', margin: 101 }),
    ).toThrow(/margin/)
  })
  it('handles reserved and unsafe output names', () => {
    expect(pdfFilename('CON.pdf')).toBe('_CON.pdf')
    expect(pdfFilename('../report.PDF')).toBe('.._report.pdf')
    expect(pdfFilename('')).toBe('bytetrim.pdf')
  })
})
