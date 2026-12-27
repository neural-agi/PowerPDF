import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  exportToAndroid,
  type AndroidExportBridge,
  type BinaryExportPort,
  type ExportMode,
} from '../app/android/export'

let nativeExport: Promise<AndroidExportBridge> | undefined

interface ExportProps {
  blob: Blob
  name: string
  url?: string
  className: string
  children: ReactNode
}

export function ExportActions({ blob, name, url, className, children }: ExportProps) {
  if (import.meta.env.MODE === 'android') return <NativeExportActions blob={blob} name={name} />
  return (
    url && (
      <a className={className} href={url} download={name}>
        {children}
      </a>
    )
  )
}

function NativeExportActions({ blob, name }: { blob: Blob; name: string }) {
  const operation = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  useEffect(() => () => operation.current?.abort(), [])

  async function exportResult(mode: ExportMode) {
    if (operation.current) return
    const controller = new AbortController()
    operation.current = controller
    const port = (window as Window & { PowerPdfExport?: BinaryExportPort }).PowerPdfExport
    setError('')
    setStatus(
      mode === 'save' ? 'Choose where to save the file.' : 'Preparing the file for sharing.',
    )
    setBusy(true)
    try {
      nativeExport ??= import('@capacitor/core').then(({ registerPlugin }) =>
        registerPlugin<AndroidExportBridge>('DocumentExport'),
      )
      const exported = await exportToAndroid(
        await nativeExport,
        port,
        blob,
        name,
        mode,
        controller.signal,
      )
      if (!controller.signal.aborted) {
        setStatus(
          exported ? (mode === 'save' ? 'File saved.' : 'Share sheet opened.') : 'Save cancelled.',
        )
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setStatus('')
        setError(cause instanceof Error ? cause.message : 'The export could not be completed.')
      }
    } finally {
      operation.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <div className="native-export">
      <div className="file-actions">
        <button
          type="button"
          className="action primary"
          disabled={busy}
          aria-label={`Save ${name}`}
          onClick={() => void exportResult('save')}
        >
          Save
        </button>
        <button
          type="button"
          className="action secondary"
          disabled={busy}
          aria-label={`Share ${name}`}
          onClick={() => void exportResult('share')}
        >
          Share
        </button>
      </div>
      {status && (
        <p className="muted" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
