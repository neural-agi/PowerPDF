import { runImageJob, type ImageOperation } from '../features/images/imageJob'
import type { ImageResult } from '../features/images/imageProcessing'

export interface ImageRequest {
  id: string
  file: File
  operation: ImageOperation
}
export type ImageResponse =
  | { id: string; result: ImageResult & { estimate?: number } }
  | { id: string; error: string; fallback: boolean }

self.onmessage = async (event: MessageEvent<ImageRequest>) => {
  const { id, file, operation } = event.data
  let response: ImageResponse
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
      throw new Error('Worker canvas unavailable.')
    }
    const canvas = new OffscreenCanvas(1, 1)
    const format = operation.kind === 'target' ? operation.format : operation.options.format
    if (
      !canvas.getContext('2d') ||
      (await canvas.convertToBlob({ type: format })).type !== format
    ) {
      throw new Error('Worker output format unavailable.')
    }
    canvas.width = canvas.height = 0
  } catch {
    self.postMessage({
      id,
      error: 'Worker capability unavailable.',
      fallback: true,
    } satisfies ImageResponse)
    return
  }
  try {
    response = { id, result: await runImageJob(file, operation) }
  } catch (error) {
    response = {
      id,
      error: error instanceof Error ? error.message : 'Image processing failed.',
      fallback: false,
    }
  }
  self.postMessage(response)
}
