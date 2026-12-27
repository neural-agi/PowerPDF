import { createZipFiles } from '../../lib/zip'
import type { QueueItem } from './batchQueue'

export async function createResultsZip(items: QueueItem[], progress: (percent: number) => void) {
  const completed = items.filter(
    (item) => item.status === 'Completed' && item.result?.blob.size && item.outputName,
  )
  if (!completed.length) throw new Error('Process at least one image before exporting.')
  return createZipFiles(
    completed.map((item) => ({ name: item.outputName!, blob: item.result!.blob })),
    progress,
  )
}
