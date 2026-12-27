import { useEffect, useRef, useState } from 'react'
import { exportPrefix } from '../../app/platform'
import { ExportActions } from '../../components/ExportActions'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import { formatBytes, percentageReduction } from '../../lib/files'
import { batchLimits, type QueueItem } from './batchQueue'
import type { ImageWorkspaceState } from './useImageWorkspace'
import { createResultsZip } from './zipExport'

function QueueRow({ item, remove }: { item: QueueItem; remove: () => void }) {
  const url = useObjectUrl(item.result?.blob)
  return (
    <li className="queue-row">
      <div className="queue-file">
        <strong title={item.filename}>{item.filename}</strong>
        <span className="muted">
          {formatBytes(item.size)}
          {item.result &&
            ` → ${formatBytes(item.result.blob.size)} · ${Math.abs(percentageReduction(item.size, item.result.blob.size))}% ${item.result.blob.size > item.size ? 'increase' : 'reduction'}`}
        </span>
        {item.error && <span className="queue-error">{item.error}</span>}
        {item.targetAchieved !== undefined && (
          <span>{item.targetAchieved ? 'Target achieved' : 'Target not achieved'}</span>
        )}
      </div>
      <span className="queue-status">{item.status}</span>
      <div className="file-actions">
        {item.result && item.outputName && (
          <ExportActions
            blob={item.result.blob}
            url={url}
            name={item.outputName}
            className="action secondary"
          >
            Download
          </ExportActions>
        )}
        <button
          type="button"
          className="action secondary"
          aria-label={`Remove ${item.filename}`}
          onClick={remove}
        >
          Remove
        </button>
      </div>
    </li>
  )
}

export function BatchPanel({
  state,
  onProcess,
}: {
  state: ImageWorkspaceState
  onProcess: (retry?: boolean) => void
}) {
  const { items, queue, busy } = state
  const [archive, setArchive] = useState<{ blob: Blob; items: QueueItem[] }>()
  const [progress, setProgress] = useState<number>()
  const [error, setError] = useState('')
  const generation = useRef(0)
  const zipUrl = useObjectUrl(archive?.items === items ? archive.blob : undefined)
  useEffect(() => {
    generation.current++
    // Release the archive when its source results change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setArchive(undefined)
    setProgress(undefined)
  }, [items])
  useEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  const canProcess = items.some(
    (item) => item.valid && (item.status === 'Pending' || item.status === 'Cancelled'),
  )
  const canRetry = items.some((item) => item.valid && item.status === 'Failed')
  const hasValidInput = items.some((item) => item.valid)
  const completed = items.filter((item) => item.status === 'Completed').length
  const failed = items.filter((item) => item.status === 'Failed').length
  const remaining = items.filter(
    (item) => item.status === 'Pending' || item.status === 'Processing',
  ).length

  async function exportZip() {
    if (progress !== undefined) return
    const token = ++generation.current
    setArchive(undefined)
    setError('')
    setProgress(0)
    try {
      const blob = await createResultsZip(items, (value) => {
        if (token !== generation.current) throw new Error('ZIP export cancelled.')
        if (token === generation.current) setProgress(value)
      })
      if (token === generation.current) setArchive({ blob, items })
    } catch (cause) {
      if (token === generation.current)
        setError(cause instanceof Error ? cause.message : 'ZIP export failed.')
    } finally {
      if (token === generation.current) setProgress(undefined)
    }
  }

  return (
    <section className="panel batch-panel" aria-labelledby="queue-title">
      <div className="panel-heading">
        <h2 id="queue-title">Batch queue</h2>
      </div>
      <div className="panel-body">
        <p className="muted">
          {items.length} {items.length === 1 ? 'file' : 'files'} ·{' '}
          {formatBytes(items.reduce((sum, item) => sum + item.size, 0))} input
        </p>
        <p className="muted">
          Up to {batchLimits.files} files · {formatBytes(batchLimits.inputBytes)} input ·{' '}
          {formatBytes(batchLimits.outputBytes)} retained output
        </p>
        <p role="status">
          {completed} completed · {failed} failed · {remaining} remaining ·{' '}
          {items.filter((item) => item.status === 'Cancelled').length} cancelled
        </p>
        <label className="sr-only" htmlFor="batch-progress">
          Completed files
        </label>
        <progress id="batch-progress" max={Math.max(1, items.length)} value={completed} />
        <div className="file-actions queue-actions">
          <button
            type="button"
            className="action primary"
            disabled={Boolean(busy) || !canProcess}
            onClick={() => onProcess()}
          >
            Process all
          </button>
          <button
            type="button"
            className="action secondary"
            disabled={!busy}
            onClick={state.cancel}
          >
            Cancel processing
          </button>
          <button
            type="button"
            className="action secondary"
            disabled={Boolean(busy) || !canRetry}
            onClick={() => onProcess(true)}
          >
            Retry failed
          </button>
          <button
            type="button"
            className="action secondary"
            disabled={Boolean(busy) || !hasValidInput}
            onClick={() => {
              queue.reset()
              onProcess()
            }}
          >
            Reprocess all
          </button>
          <button type="button" className="action secondary" onClick={state.remove}>
            Clear queue
          </button>
          <button
            type="button"
            className="action secondary"
            disabled={!completed || progress !== undefined || Boolean(busy)}
            onClick={() => void exportZip()}
          >
            Create ZIP
          </button>
          {archive?.items === items && (
            <ExportActions
              blob={archive.blob}
              url={zipUrl}
              name={`${exportPrefix}-results.zip`}
              className="action primary"
            >
              Download ZIP
            </ExportActions>
          )}
        </div>
        {progress !== undefined && <p role="status">Generating ZIP · {Math.floor(progress)}%</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <ul className="queue-list" aria-label="Image queue">
          {items.map((item) => (
            <QueueRow key={item.id} item={item} remove={() => queue.remove(item.id)} />
          ))}
        </ul>
      </div>
    </section>
  )
}
