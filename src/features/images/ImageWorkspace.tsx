import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import {
  ArrowDownToLine,
  FileImage,
  ImagePlus,
  RotateCcw,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { androidBuild } from '../../app/platform'
import { ExportActions } from '../../components/ExportActions'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import { formatBytes, outputFilename, percentageReduction } from '../../lib/files'
import { imageFormats } from '../../types/image'
import { imageAccept, maxFileMiB, type ImageResult, type OpenImage } from './imageProcessing'
import { BatchPanel } from './BatchPanel'
import type { ImageWorkspaceState } from './useImageWorkspace'

function ImagePreview({ blob, alt }: { blob: Blob; alt: string }) {
  const url = useObjectUrl(blob)
  return <div className="image-preview">{url && <img src={url} alt={alt} />}</div>
}

function SourceImage({ state, outputUrl }: { state: ImageWorkspaceState; outputUrl?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const sourceButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const { image, busy, sourceError, choose, remove } = state

  useEffect(() => {
    if (busy || !restoreFocus.current) return
    restoreFocus.current = false
    if (document.activeElement === document.body) sourceButton.current?.focus()
  }, [busy, image])

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    restoreFocus.current = false
    void choose(event.dataTransfer.files)
  }

  function removeImage() {
    restoreFocus.current = true
    remove()
  }

  return (
    <section className="panel" aria-labelledby="source-title">
      <div className="panel-heading">
        <FileImage size={18} aria-hidden="true" />
        <h2 id="source-title">Source image</h2>
      </div>
      <div className="panel-body">
        <input
          ref={input}
          type="file"
          multiple
          accept={imageAccept}
          hidden
          aria-label="Source image file"
          onChange={(event) => {
            if (event.target.files?.length) {
              restoreFocus.current = document.activeElement === sourceButton.current
              void choose(event.target.files)
            }
            event.target.value = ''
          }}
        />
        <div
          className={`dropzone ${image ? 'has-image' : ''} ${dragging ? 'is-dragging' : ''}`}
          onDragEnter={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return
            event.preventDefault()
            dragDepth.current += 1
            setDragging(true)
          }}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDragLeave={() => {
            dragDepth.current = Math.max(0, dragDepth.current - 1)
            if (dragDepth.current === 0) setDragging(false)
          }}
          onDrop={drop}
        >
          {image ? (
            <div
              className={`preview-pair ${outputUrl ? 'has-output' : ''}`}
              role={outputUrl ? 'group' : undefined}
              aria-label={outputUrl ? 'Image comparison' : undefined}
            >
              <figure>
                {outputUrl && <figcaption>Original</figcaption>}
                <ImagePreview blob={image.blob} alt="Original image preview" />
              </figure>
              {outputUrl && (
                <figure>
                  <figcaption>Output</figcaption>
                  <div className="image-preview">
                    <img src={outputUrl} alt="Processed image preview" />
                  </div>
                </figure>
              )}
            </div>
          ) : (
            <div className="empty-source">
              <div className="feature-icon">
                <ImagePlus size={26} aria-hidden="true" />
              </div>
              <p className="drop-title">
                {state.items.length
                  ? 'Add images to the queue'
                  : androidBuild
                    ? 'Choose one or more images'
                    : 'Drop one or more images'}
              </p>
              <p className="muted" id="file-formats">
                PNG, JPEG or WebP · Up to {maxFileMiB} MiB each
              </p>
              <button
                ref={sourceButton}
                type="button"
                className="action secondary"
                aria-describedby="file-formats"
                onClick={() => input.current?.click()}
              >
                <Upload size={16} aria-hidden="true" /> Choose image
              </button>
            </div>
          )}
        </div>
        {image && (
          <div className="file-details">
            <div className="file-text">
              <p className="filename" title={image.file.name}>
                {image.file.name}
              </p>
              <p className="muted">
                {imageFormats[image.format].label} · {image.width} × {image.height} px ·{' '}
                {formatBytes(image.file.size)}
              </p>
            </div>
            <div className="file-actions">
              <button
                ref={sourceButton}
                type="button"
                className="action secondary"
                onClick={() => input.current?.click()}
              >
                Replace image
              </button>
              <button type="button" className="action secondary" onClick={removeImage}>
                Remove image
              </button>
            </div>
          </div>
        )}
        <div role="status">
          {busy === 'opening' && <p className="muted source-status">Opening image…</p>}
        </div>
        <div role="alert">{sourceError && <p className="error">{sourceError}</p>}</div>
      </div>
    </section>
  )
}

function Result({
  image,
  result,
  suffix,
  url,
}: {
  image: OpenImage
  result: ImageResult
  suffix: string
  url?: string
}) {
  const isLarger = result.blob.size > image.file.size
  const change = Math.abs(percentageReduction(image.file.size, result.blob.size))
  const targetMet = result.limit !== undefined && result.blob.size <= result.limit

  return (
    <div className="result-content">
      {result.limit !== undefined && (
        <p className={`target-status ${targetMet ? 'target-met' : 'target-missed'}`} role="status">
          <strong>{targetMet ? 'Target achieved' : 'Target not achieved'}</strong>
          <span>
            {result.blob.size.toLocaleString('en')} B output · {result.limit.toLocaleString('en')} B
            limit
          </span>
        </p>
      )}
      <dl className="metrics">
        <div>
          <dt>Original</dt>
          <dd>{formatBytes(image.file.size)}</dd>
        </div>
        <div>
          <dt>Actual output</dt>
          <dd>{formatBytes(result.blob.size)}</dd>
        </div>
        <div>
          <dt>{isLarger ? 'Increase' : 'Reduction'}</dt>
          <dd>{change}%</dd>
        </div>
      </dl>
      <p className="muted">
        {result.width} × {result.height} px · {imageFormats[result.format].label}
        {result.quality !== undefined && ` · ${result.quality}% quality`}
      </p>
      {isLarger && <p className="muted">The output is larger than the original.</p>}
      <ExportActions
        blob={result.blob}
        url={url}
        name={outputFilename(image.file.name, result.format, suffix)}
        className="action primary full-width"
      >
        <ArrowDownToLine size={18} aria-hidden="true" /> Download{' '}
        {imageFormats[result.format].label}
      </ExportActions>
    </div>
  )
}

interface WorkspaceProps {
  state: ImageWorkspaceState
  title: string
  action: string
  suffix: string
  icon: LucideIcon
  settings: ReactNode
  onProcess: (retry?: boolean) => void
  onReset: () => void
}

export function ImageWorkspace({
  state,
  title,
  action,
  suffix,
  icon: Icon,
  settings,
  onProcess,
  onReset,
}: WorkspaceProps) {
  const { image, result, busy, error } = state
  const outputUrl = useObjectUrl(result?.blob)
  return (
    <div className={`compressor-grid image-layout ${state.items.length ? 'has-batch' : ''}`}>
      <SourceImage state={state} outputUrl={outputUrl} />
      <section className="panel image-settings-panel" aria-labelledby="settings-title">
        <div className="panel-heading">
          <Icon size={18} aria-hidden="true" />
          <h2 id="settings-title">{title}</h2>
          <button
            type="button"
            className="action secondary reset-action"
            onClick={onReset}
            disabled={Boolean(busy)}
          >
            <RotateCcw size={14} aria-hidden="true" /> Reset
          </button>
        </div>
        <form
          className="panel-body image-settings"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if ((image || state.items.length) && !busy) onProcess()
          }}
        >
          <fieldset className="settings-fields" disabled={busy === 'processing'}>
            <legend className="sr-only">{title}</legend>
            {settings}
          </fieldset>
          <div role="alert">{error && <p className="error">{error}</p>}</div>
          {state.items.length === 0 && (
            <button
              type="submit"
              className="action primary full-width"
              disabled={!image && !state.items.length}
              aria-disabled={busy === 'processing' || undefined}
            >
              <Icon size={17} aria-hidden="true" /> {action}
            </button>
          )}
        </form>
      </section>

      {state.items.length === 0 && (
        <section className="panel image-result-panel" aria-labelledby="result-title">
          <div className="panel-heading">
            <ArrowDownToLine size={18} aria-hidden="true" />
            <h2 id="result-title">Result</h2>
          </div>
          <div className="panel-body">
            <div className={result ? 'sr-only' : 'muted'} role="status">
              {busy === 'processing' && 'Processing image…'}
              {busy !== 'processing' &&
                (result
                  ? androidBuild
                    ? 'Output ready to save or share.'
                    : 'Output ready to download.'
                  : 'Your processed image will appear here.')}
            </div>
            {image && result && (
              <Result image={image} result={result} suffix={suffix} url={outputUrl} />
            )}
          </div>
        </section>
      )}
      {state.items.length > 0 && <BatchPanel state={state} onProcess={onProcess} />}
    </div>
  )
}
