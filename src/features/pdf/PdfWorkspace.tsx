import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Files, Upload } from 'lucide-react'
import { androidBuild, exportPrefix, productName } from '../../app/platform'
import { ExportActions } from '../../components/ExportActions'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import { formatBytes } from '../../lib/files'
import { createZipFiles } from '../../lib/zip'
import { imageAccept, validateImage } from '../images/imageProcessing'
import { executeImageJob } from '../images/jobRunner'
import {
  checkInputLimits,
  imagesToPdf,
  loadPdf,
  mergePdfs,
  pdfLimits,
  splitPdf,
  type ImagePdfOptions,
  type PdfOutput,
  type PdfSource,
  type SplitMode,
} from './pdfEngine'

type Tool = 'merge' | 'split' | 'images'
interface Source extends PdfSource {
  thumbnail?: Blob
  pixels?: number
}

function Thumbnail({ blob }: { blob: Blob }) {
  const url = useObjectUrl(blob)
  return url && <img className="pdf-thumbnail" src={url} alt="Source image preview" />
}

function OutputLink({ output }: { output: PdfOutput }) {
  const url = useObjectUrl(output.blob)
  return (
    <li className="queue-row">
      <div className="queue-file">
        <strong>{output.name}</strong>
        <span className="muted">
          {output.pages} {output.pages === 1 ? 'page' : 'pages'} · {formatBytes(output.blob.size)}
        </span>
      </div>
      <ExportActions blob={output.blob} url={url} name={output.name} className="action primary">
        Download PDF
      </ExportActions>
    </li>
  )
}

function PdfOutputs({ outputs }: { outputs: PdfOutput[] }) {
  const [archive, setArchive] = useState<Blob>()
  const [progress, setProgress] = useState<number>()
  const [error, setError] = useState('')
  const active = useRef(true)
  const working = useRef(false)
  const archiveUrl = useObjectUrl(archive)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  async function zip() {
    if (working.current) return
    working.current = true
    setProgress(0)
    setArchive(undefined)
    setError('')
    try {
      const blob = await createZipFiles(outputs, (percent) => {
        if (!active.current) throw new Error('ZIP result discarded.')
        setProgress(percent)
      })
      if (active.current) setArchive(blob)
    } catch (cause) {
      if (active.current) setError(cause instanceof Error ? cause.message : 'ZIP export failed.')
    } finally {
      working.current = false
      if (active.current) setProgress(undefined)
    }
  }

  return (
    <section className="panel pdf-output-panel" aria-labelledby="pdf-output-title">
      <div className="panel-heading">
        <h2 id="pdf-output-title">Output</h2>
      </div>
      <div className="panel-body">
        <p className="muted" role="status">
          {outputs.length} PDF {outputs.length === 1 ? 'file' : 'files'} ·{' '}
          {formatBytes(outputs.reduce((sum, output) => sum + output.blob.size, 0))} total
        </p>
        <ul className="queue-list pdf-output-list">
          {outputs.map((output) => (
            <OutputLink key={output.name} output={output} />
          ))}
        </ul>
        {outputs.length > 1 && (
          <div className="file-actions">
            <button
              type="button"
              className="action secondary"
              disabled={progress !== undefined}
              onClick={() => void zip()}
            >
              Create ZIP
            </button>
            {archive && (
              <ExportActions
                blob={archive}
                url={archiveUrl}
                name={`${exportPrefix}-pdfs.zip`}
                className="action primary"
              >
                Download ZIP
              </ExportActions>
            )}
          </div>
        )}
        {progress !== undefined && <p role="status">Generating ZIP · {Math.floor(progress)}%</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}

export function PdfWorkspace({ tool }: { tool: Tool }) {
  const [sources, setSources] = useState<Source[]>([])
  const [rejected, setRejected] = useState<string[]>([])
  const [outputs, setOutputs] = useState<PdfOutput[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'opening' | 'processing' | 'discarding'>()
  const [dragging, setDragging] = useState(false)
  const [queueAnnouncement, setQueueAnnouncement] = useState('')
  const [filename, setFilename] = useState(
    tool === 'merge' ? 'merged' : tool === 'split' ? 'extracted' : 'images',
  )
  const [splitMode, setSplitMode] = useState<SplitMode>('ranges')
  const [ranges, setRanges] = useState('')
  const [interval, setInterval] = useState('1')
  const [paper, setPaper] = useState<ImagePdfOptions['paper']>('a4')
  const [orientation, setOrientation] = useState<ImagePdfOptions['orientation']>('portrait')
  const [margin, setMargin] = useState('10')
  const [fit, setFit] = useState<ImagePdfOptions['fit']>('fit')
  const [background, setBackground] = useState('#ffffff')
  const input = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController>(undefined)
  const locked = useRef(false)
  const mounted = useRef(true)
  const dragDepth = useRef(0)
  const images = tool === 'images'
  const totalPages = sources.reduce((sum, source) => sum + source.pages, 0)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      controller.current?.abort()
    }
  }, [])

  async function work(kind: 'opening' | 'processing', run: (signal: AbortSignal) => Promise<void>) {
    if (locked.current) return
    locked.current = true
    const current = new AbortController()
    controller.current = current
    setBusy(kind)
    setError('')
    setOutputs([])
    try {
      await run(current.signal)
    } catch (cause) {
      if (mounted.current && !current.signal.aborted)
        setError(
          cause instanceof Error ? cause.message : 'Processing failed. Try a smaller document.',
        )
    } finally {
      locked.current = false
      if (mounted.current) setBusy(undefined)
    }
  }

  function select(files: FileList | File[]) {
    const incoming = Array.from(files)
    if (!incoming.length || locked.current) return
    if (tool === 'split' && incoming.length !== 1) {
      setRejected(['Choose one PDF for splitting.'])
      return
    }
    void work('opening', async (signal) => {
      const accepted = tool === 'split' ? [] : [...sources]
      const failures: string[] = []
      for (const file of incoming) {
        signal.throwIfAborted()
        try {
          if (
            accepted.some(
              (source) =>
                source.file.name === file.name &&
                source.file.size === file.size &&
                source.file.lastModified === file.lastModified,
            )
          ) {
            throw new Error('Duplicate selection skipped.')
          }
          checkInputLimits(
            [...accepted.map((source) => source.file), file],
            accepted.reduce((sum, source) => sum + source.pages, 0) + (images ? 1 : 0),
          )
          let source: Source
          if (images) {
            const dimensions = await validateImage(file, signal)
            const pixels = dimensions.width * dimensions.height
            if (
              accepted.reduce((sum, entry) => sum + (entry.pixels ?? 0), 0) + pixels >
              pdfLimits.imagePixels
            ) {
              throw new Error(
                `Use up to ${pdfLimits.imagePixels / 1_000_000} megapixels of images in one PDF.`,
              )
            }
            const thumbnail = await executeImageJob(
              file,
              {
                kind: 'resize',
                options: { format: 'image/png', quality: 100 },
                size: { width: 256, height: 256 },
                locked: true,
                upscale: true,
              },
              signal,
            )
            source = { id: crypto.randomUUID(), file, pages: 1, thumbnail: thumbnail.blob, pixels }
          } else {
            const pdf = await loadPdf(file, signal)
            source = { id: crypto.randomUUID(), file, pages: pdf.getPageCount() }
          }
          checkInputLimits(
            [...accepted.map((entry) => entry.file), file],
            accepted.reduce((sum, entry) => sum + entry.pages, 0) + source.pages,
          )
          accepted.push(source)
        } catch (cause) {
          signal.throwIfAborted()
          failures.push(
            `${file.name}: ${cause instanceof Error ? cause.message : 'File could not be read.'}`,
          )
        }
      }
      signal.throwIfAborted()
      if (mounted.current) {
        setSources(accepted)
        setRejected(failures)
      }
    })
  }

  function move(index: number, direction: number) {
    setOutputs([])
    setQueueAnnouncement(
      `${sources[index]!.file.name} moved to position ${index + direction + 1} of ${sources.length}.`,
    )
    setSources((current) => {
      const next = [...current]
      const item = next.splice(index, 1)[0]!
      next.splice(index + direction, 0, item)
      return next
    })
  }

  function process() {
    void work('processing', async (signal) => {
      let next: PdfOutput[]
      if (tool === 'merge') next = [await mergePdfs(sources, filename, signal)]
      else if (tool === 'split') {
        if (!sources[0]) throw new Error('Choose a PDF first.')
        next = await splitPdf(
          sources[0].file,
          splitMode,
          ranges,
          Number(interval),
          filename,
          signal,
        )
      } else {
        next = [
          await imagesToPdf(
            sources.map((source) => source.file),
            {
              paper,
              orientation,
              margin: Number(margin),
              fit,
              background,
            },
            filename,
            async (file, jobSignal) => {
              const { format } = await validateImage(file, jobSignal)
              return executeImageJob(
                file,
                {
                  kind: 'encode',
                  options: {
                    format: format === 'image/jpeg' ? 'image/jpeg' : 'image/png',
                    quality: 95,
                  },
                },
                jobSignal ?? signal,
              )
            },
            signal,
          ),
        ]
      }
      signal.throwIfAborted()
      if (mounted.current) setOutputs(next)
    })
  }

  const action = tool === 'merge' ? 'Merge PDFs' : tool === 'split' ? 'Split PDF' : 'Generate PDF'
  const options: ReactNode =
    tool === 'split' ? (
      <>
        <label className="setting-field">
          <span>Split mode</span>
          <select
            value={splitMode}
            onChange={(event) => setSplitMode(event.target.value as SplitMode)}
          >
            <option value="ranges">Extract page ranges</option>
            <option value="pages">Every page separately</option>
            <option value="interval">Fixed page intervals</option>
          </select>
        </label>
        {splitMode === 'ranges' && (
          <label className="setting-field">
            <span>Page ranges</span>
            <input
              value={ranges}
              placeholder="1-3,7,10-12"
              onChange={(event) => setRanges(event.target.value)}
              aria-describedby="range-help"
            />
          </label>
        )}
        {splitMode === 'ranges' && (
          <p id="range-help" className="muted">
            Overlapping and duplicate pages appear once, in document order.
          </p>
        )}
        {splitMode === 'interval' && (
          <label className="setting-field">
            <span>Pages per output</span>
            <input
              type="number"
              min="1"
              step="1"
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
            />
          </label>
        )}
      </>
    ) : images ? (
      <>
        <label className="setting-field">
          <span>Page size</span>
          <select
            value={paper}
            onChange={(event) => setPaper(event.target.value as ImagePdfOptions['paper'])}
          >
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
            <option value="original">Original image (96 dpi)</option>
          </select>
        </label>
        <label className="setting-field">
          <span>Orientation</span>
          <select
            value={orientation}
            onChange={(event) =>
              setOrientation(event.target.value as ImagePdfOptions['orientation'])
            }
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
        <label className="setting-field">
          <span>Margin (mm)</span>
          <input
            type="number"
            min="0"
            max="100"
            step="any"
            value={margin}
            onChange={(event) => setMargin(event.target.value)}
          />
        </label>
        <label className="setting-field">
          <span>Image placement</span>
          <select
            value={fit}
            onChange={(event) => setFit(event.target.value as ImagePdfOptions['fit'])}
          >
            <option value="fit">Fit to page</option>
            <option value="fill">Fill page (crop)</option>
          </select>
        </label>
        <p className="muted">
          {fit === 'fill'
            ? 'Fill preserves aspect ratio and crops image edges to fill the area inside the margins.'
            : 'Fit preserves the whole image and its aspect ratio.'}
        </p>
        <label className="setting-field">
          <span>Page background</span>
          <input
            type="color"
            value={background}
            onChange={(event) => setBackground(event.target.value)}
          />
        </label>
      </>
    ) : null

  return (
    <div className="compressor-grid pdf-layout">
      <div className="settings-stack pdf-source-stack">
        <section className="panel" aria-labelledby="pdf-source-title">
          <div className="panel-heading">
            <Files size={18} aria-hidden="true" />
            <h2 id="pdf-source-title">{images ? 'Source images' : 'Source documents'}</h2>
          </div>
          <div className="panel-body">
            <input
              ref={input}
              hidden
              type="file"
              multiple={tool !== 'split'}
              accept={images ? imageAccept : 'application/pdf,.pdf'}
              aria-label={images ? 'Image files' : 'PDF files'}
              onChange={(event) => {
                if (event.target.files) select(event.target.files)
                event.target.value = ''
              }}
            />
            <div
              className={`dropzone pdf-dropzone ${dragging ? 'is-dragging' : ''}`}
              onDragEnter={(event) => {
                if (!event.dataTransfer.types.includes('Files')) return
                event.preventDefault()
                dragDepth.current++
                setDragging(true)
              }}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault()
              }}
              onDragLeave={() => {
                dragDepth.current = Math.max(0, dragDepth.current - 1)
                if (!dragDepth.current) setDragging(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                dragDepth.current = 0
                setDragging(false)
                select(event.dataTransfer.files)
              }}
            >
              <div className="empty-source">
                <p className="drop-title">
                  {androidBuild
                    ? images
                      ? 'Choose images for this PDF'
                      : 'Choose PDF documents'
                    : images
                      ? 'Drop images here'
                      : tool === 'split'
                        ? 'Drop a PDF here'
                        : 'Drop PDFs here'}
                </p>
                <p className="muted">
                  {images ? 'JPEG, PNG or WebP' : 'Unencrypted PDF files'} · Up to{' '}
                  {formatBytes(pdfLimits.fileBytes)} per file
                </p>
                <button
                  className="action secondary"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => input.current?.click()}
                >
                  <Upload size={16} aria-hidden="true" />
                  {images
                    ? 'Choose images'
                    : tool === 'split' && sources.length
                      ? 'Replace PDF'
                      : 'Choose PDFs'}
                </button>
              </div>
            </div>
            {rejected.length > 0 && (
              <ul className="pdf-rejections" role="alert">
                {rejected.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            )}
            <p role="status" className="sr-only">
              {queueAnnouncement}
            </p>
            {sources.length > 0 && (
              <>
                <p className="muted pdf-summary">
                  {sources.length} {sources.length === 1 ? 'file' : 'files'} ·{' '}
                  {formatBytes(sources.reduce((sum, source) => sum + source.file.size, 0))} ·{' '}
                  {totalPages}{' '}
                  {images
                    ? totalPages === 1
                      ? 'image'
                      : 'images'
                    : totalPages === 1
                      ? 'page'
                      : 'pages'}
                </p>
                <ul className="queue-list" aria-label="Document queue">
                  {sources.map((source, index) => (
                    <li className="queue-row" key={source.id}>
                      {source.thumbnail && <Thumbnail blob={source.thumbnail} />}
                      <div className="queue-file">
                        <strong>{source.file.name}</strong>
                        <span className="muted">
                          {formatBytes(source.file.size)}
                          {!images && ` · ${source.pages} ${source.pages === 1 ? 'page' : 'pages'}`}
                        </span>
                      </div>
                      <div className="file-actions">
                        {tool !== 'split' && (
                          <>
                            <button
                              type="button"
                              className="action secondary"
                              aria-label={`Move ${source.file.name} up`}
                              disabled={Boolean(busy) || index === 0}
                              onClick={() => move(index, -1)}
                            >
                              <ArrowUp size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="action secondary"
                              aria-label={`Move ${source.file.name} down`}
                              disabled={Boolean(busy) || index === sources.length - 1}
                              onClick={() => move(index, 1)}
                            >
                              <ArrowDown size={16} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="action secondary"
                          disabled={Boolean(busy)}
                          aria-label={`Remove ${source.file.name}`}
                          onClick={() => {
                            setSources(sources.filter((item) => item.id !== source.id))
                            setOutputs([])
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="action secondary pdf-summary"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setSources([])
                    setOutputs([])
                    setRejected([])
                    setError('')
                  }}
                >
                  Clear queue
                </button>
              </>
            )}
          </div>
        </section>
      </div>
      <section className="panel pdf-settings-panel" aria-labelledby="pdf-settings-title">
        <div className="panel-heading">
          <h2 id="pdf-settings-title">{images ? 'Page settings' : 'PDF settings'}</h2>
        </div>
        <form
          className="panel-body image-settings"
          noValidate
          onChangeCapture={() => {
            setOutputs([])
            setError('')
          }}
          onSubmit={(event) => {
            event.preventDefault()
            process()
          }}
        >
          <fieldset disabled={Boolean(busy)} className="settings-fields">
            <legend className="sr-only">PDF output settings</legend>
            {options}
            <label className="setting-field">
              <span>Output filename</span>
              <input value={filename} onChange={(event) => setFilename(event.target.value)} />
            </label>
          </fieldset>
          <p className="muted pdf-notice">
            {images
              ? 'Image metadata is discarded. Transparent areas show the page background. JPEG sources are re-encoded at 95% quality.'
              : `Password-protected PDFs are unsupported. Digital signatures may become invalid. Forms, bookmarks and accessibility tags may be lost. Annotations, metadata and active content may remain. ${productName} does not sanitize or securely redact PDFs.`}
          </p>
          <details className="processing-details">
            <summary>Processing and metadata</summary>
            <p className="muted">
              PDF parsing, copying and saving run locally on the main thread and can briefly pause
              the interface. Discarding suppresses the result after the current step finishes.
              Source document title and author are discarded, while page resources may retain
              metadata. Originals are preserved.
            </p>
          </details>
          <p className="muted">
            Up to {pdfLimits.files} files · {formatBytes(pdfLimits.inputBytes)} total input ·{' '}
            {pdfLimits.pages} pages · {formatBytes(pdfLimits.outputBytes)} combined output
          </p>
          <div role="alert">{error && <p className="error">{error}</p>}</div>
          <div role="status">
            {busy === 'opening'
              ? 'Validating files…'
              : busy === 'processing'
                ? 'Processing documents…'
                : busy === 'discarding'
                  ? 'Result discarded. Waiting for the current step to finish…'
                  : ''}
          </div>
          <button
            type="submit"
            className="action primary full-width"
            disabled={Boolean(busy) || !sources.length}
          >
            {action}
          </button>
          {busy && (
            <button
              type="button"
              className="action secondary"
              disabled={busy === 'discarding'}
              onClick={() => {
                controller.current?.abort()
                setBusy('discarding')
              }}
            >
              Discard operation
            </button>
          )}
        </form>
      </section>
      {outputs.length > 0 && (
        <PdfOutputs
          key={
            outputs.map((output) => output.name).join('|') +
            outputs.reduce((sum, output) => sum + output.blob.size, 0)
          }
          outputs={outputs}
        />
      )}
    </div>
  )
}
