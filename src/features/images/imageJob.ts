import type { Dimensions, LossyImageFormat } from '../../types/image'
import {
  compressToTarget,
  encodeImage,
  openImage,
  resizeImage,
  estimateOutput,
  type EncodeOptions,
  type OpenImage,
} from './imageProcessing'
import { fitDimensions, scaleDimensions, validateDimensions } from './dimensions'

export type ImageOperation =
  | { kind: 'encode'; options: EncodeOptions }
  | { kind: 'estimate'; options: EncodeOptions }
  | { kind: 'target'; format: LossyImageFormat; limit: number; reduce: boolean }
  | {
      kind: 'resize'
      options: EncodeOptions
      size?: Dimensions
      percent?: number
      locked: boolean
      upscale: boolean
    }

export async function applyOperation(
  image: OpenImage,
  operation: ImageOperation,
  signal?: AbortSignal,
) {
  switch (operation.kind) {
    case 'target':
      return compressToTarget(image, operation.format, operation.limit, operation.reduce, signal)
    case 'resize': {
      if (operation.size) validateDimensions(operation.size)
      const size =
        operation.percent !== undefined
          ? scaleDimensions(image, operation.percent / 100)
          : (operation.size ?? image)
      if (
        operation.percent !== undefined &&
        (!Number.isFinite(operation.percent) || operation.percent <= 0)
      ) {
        throw new Error('Enter a percentage greater than zero.')
      }
      return resizeImage(
        image,
        operation.locked && operation.percent === undefined
          ? fitDimensions(image, size, true)
          : size,
        operation.options,
        operation.upscale,
        signal,
      )
    }
    case 'estimate': {
      const bytes = await estimateOutput(image, operation.options, signal)
      return {
        blob: new Blob(),
        format: operation.options.format,
        width: image.width,
        height: image.height,
        estimate: bytes,
      }
    }
    case 'encode':
      return encodeImage(image, operation.options, image, signal)
  }
}

export async function runImageJob(file: File, operation: ImageOperation, signal?: AbortSignal) {
  const image = await openImage(file, signal)
  try {
    return await applyOperation(image, operation, signal)
  } finally {
    image.bitmap.close()
  }
}
