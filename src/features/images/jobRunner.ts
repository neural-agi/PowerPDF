import { runImageJob, type ImageOperation } from './imageJob'
import type { ImageRequest, ImageResponse } from '../../workers/image.worker'

export async function executeImageJob(
  file: File,
  operation: ImageOperation,
  signal: AbortSignal,
  id: string = crypto.randomUUID(),
) {
  signal.throwIfAborted()
  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  ) {
    return runImageJob(file, operation, signal)
  }
  const response = await new Promise<ImageResponse>((resolve, reject) => {
    let worker: Worker
    try {
      worker = new Worker(new URL('../../workers/image.worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      resolve({ id, error: 'Worker startup failed.', fallback: true })
      return
    }
    const cleanup = () => {
      worker.terminate()
      signal.removeEventListener('abort', abort)
      window.clearTimeout(timeout)
    }
    const abort = () => {
      cleanup()
      reject(new DOMException('Cancelled', 'AbortError'))
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      resolve({ id, error: 'Worker timed out. Try a smaller image.', fallback: false })
    }, 120_000)
    signal.addEventListener('abort', abort, { once: true })
    worker.onmessage = (event: MessageEvent<ImageResponse>) => {
      if (event.data.id !== id) return
      cleanup()
      resolve(event.data)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      cleanup()
      resolve({ id, error: 'Worker could not start.', fallback: true })
    }
    try {
      worker.postMessage({ id, file, operation } satisfies ImageRequest)
    } catch {
      cleanup()
      resolve({ id, error: 'Worker messaging unavailable.', fallback: true })
    }
    if (signal.aborted) abort()
  })
  signal.throwIfAborted()
  if ('result' in response) return response.result
  if (response.fallback) return runImageJob(file, operation, signal)
  throw new Error(response.error)
}
