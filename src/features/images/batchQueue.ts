import type { ImageFormat } from '../../types/image'
import type { ImageResult } from './imageProcessing'
import type { ImageOperation } from './imageJob'
import { outputFilename } from '../../lib/files'

export type QueueStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed' | 'Cancelled'
export interface QueueItem {
  id: string
  file: File
  filename: string
  mime: string
  size: number
  status: QueueStatus
  outputName?: string
  result?: ImageResult
  error?: string
  valid: boolean
  targetAchieved?: boolean
}
export const batchLimits = {
  files: 30,
  inputBytes: 200 * 1024 ** 2,
  outputBytes: 150 * 1024 ** 2,
  concurrency: 2,
}
export function duplicateKey(file: File) {
  return JSON.stringify([file.name, file.size, file.type])
}
export function uniqueOutputName(name: string, used: Set<string>) {
  // Control characters are invalid in Windows filenames.
  // eslint-disable-next-line no-control-regex
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '') || 'image'
  const index = safe.lastIndexOf('.')
  const stem = index > 0 ? safe.slice(0, index) : safe
  const extension = index > 0 ? safe.slice(index) : ''
  let candidate = safe
  let number = 2
  while (used.has(candidate.toLowerCase())) candidate = `${stem} (${number++})${extension}`
  used.add(candidate.toLowerCase())
  return candidate
}

type Runner = (
  file: File,
  operation: ImageOperation,
  signal: AbortSignal,
  id: string,
) => Promise<ImageResult>
export class BatchQueue {
  items: QueueItem[] = []
  running = false
  private listeners = new Set<() => void>()
  private active = new Map<string, AbortController>()
  private generation = 0
  constructor(
    private runner: Runner,
    readonly limits = batchLimits,
  ) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  snapshot = () => this.items
  private emit() {
    this.items = [...this.items]
    this.listeners.forEach((listener) => listener())
  }
  add(file: File, mime: string, error?: string) {
    if (this.items.some((item) => duplicateKey(item.file) === duplicateKey(file)))
      return 'Duplicate skipped.'
    if (this.items.length >= this.limits.files) return `Queue limit is ${this.limits.files} files.`
    if (this.items.reduce((sum, item) => sum + item.size, 0) + file.size > this.limits.inputBytes)
      return 'Total input limit exceeded. Remove files before adding more.'
    this.items.push({
      id: crypto.randomUUID(),
      file,
      filename: file.name,
      mime,
      size: file.size,
      valid: !error,
      status: error ? 'Failed' : 'Pending',
      error,
    })
    this.emit()
  }
  remove(id: string) {
    this.active.get(id)?.abort()
    this.items = this.items.filter((item) => item.id !== id)
    this.emit()
  }
  cancel() {
    this.generation++
    this.active.forEach((controller) => controller.abort())
    this.items.forEach((item) => {
      if (item.status === 'Pending' || item.status === 'Processing') item.status = 'Cancelled'
    })
    this.running = false
    this.emit()
  }
  clear() {
    this.cancel()
    this.items = []
    this.emit()
  }
  reset() {
    this.cancel()
    this.items = this.items.map((item) => ({
      ...item,
      result: undefined,
      outputName: undefined,
      targetAchieved: undefined,
      status: item.valid ? 'Pending' : 'Failed',
      error: item.valid ? undefined : item.error,
    }))
    this.emit()
  }
  async process(operation: ImageOperation, suffix: string, retry = false) {
    if (this.running || this.active.size) return
    this.running = true
    const generation = ++this.generation
    const candidates = this.items.filter(
      (item) =>
        item.valid &&
        (retry ? item.status === 'Failed' : ['Pending', 'Cancelled'].includes(item.status)),
    )
    const format: ImageFormat =
      operation.kind === 'target' ? operation.format : operation.options.format
    const used = new Set(
      this.items.flatMap((item) => (item.outputName ? [item.outputName.toLowerCase()] : [])),
    )
    candidates.forEach((item) => {
      item.outputName = uniqueOutputName(outputFilename(item.filename, format, suffix), used)
    })
    this.emit()
    let next = 0
    const consume = async () => {
      while (next < candidates.length && generation === this.generation) {
        const item = candidates[next++]!
        if (!this.items.includes(item)) continue
        const controller = new AbortController()
        this.active.set(item.id, controller)
        item.status = 'Processing'
        item.error = undefined
        this.emit()
        try {
          const result = await this.runner(item.file, operation, controller.signal, item.id)
          if (
            controller.signal.aborted ||
            generation !== this.generation ||
            !this.items.includes(item)
          )
            continue
          const retained = this.items.reduce(
            (sum, entry) => sum + (entry.result?.blob.size ?? 0),
            0,
          )
          if (retained + result.blob.size > this.limits.outputBytes)
            throw new Error(
              'Retained output limit reached. Download results and remove completed files.',
            )
          item.result = result
          item.status = 'Completed'
          item.targetAchieved =
            result.limit === undefined ? undefined : result.blob.size <= result.limit
        } catch (error) {
          if (
            !controller.signal.aborted &&
            generation === this.generation &&
            this.items.includes(item)
          ) {
            item.status = 'Failed'
            item.error = error instanceof Error ? error.message : 'Processing failed.'
          }
        } finally {
          this.active.delete(item.id)
          this.emit()
        }
      }
    }
    await Promise.all(
      Array.from({ length: Math.min(2, Math.max(1, this.limits.concurrency)) }, consume),
    )
    if (generation === this.generation) {
      this.running = false
      this.emit()
    }
  }
}
