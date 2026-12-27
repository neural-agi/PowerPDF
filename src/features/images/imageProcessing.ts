import { imageLimits } from '../../app/platform'
import {
  imageFormats,
  type Dimensions,
  type ImageFormat,
  type LossyImageFormat,
} from '../../types/image'
import {
  dimensionsLimit,
  fitDimensions,
  scaleDimensions,
  validateDimensions,
  validateResize,
} from './dimensions'
import { imageType, readImageDimensions } from './imageHeaders'
import { searchQuality } from './targetSize'

export { imageType } from './imageHeaders'
export const imageAccept = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp'
export const maxFileMiB = imageLimits.fileMiB
const invalidImage = 'This image could not be read. It may be damaged or incomplete.'

export interface OpenImage extends Dimensions {
  file: File
  blob: Blob
  bitmap: ImageBitmap
  format: ImageFormat
}

export interface EncodeOptions {
  format: ImageFormat
  quality: number
  background?: string
}

export interface ImageResult extends Dimensions {
  blob: Blob
  format: ImageFormat
  quality?: number
  limit?: number
}

export async function validateImage(file: File, signal?: AbortSignal) {
  if (!file.size) throw new Error('This file is empty. Choose another image.')
  if (file.size > maxFileMiB * 1024 ** 2) {
    throw new Error(`Choose an image no larger than ${maxFileMiB} MiB.`)
  }

  const format = imageType(new Uint8Array(await file.slice(0, 12).arrayBuffer()))
  if (!format) throw new Error('This format is unsupported. Choose a PNG, JPEG or WebP image.')

  const blob = file.slice(0, file.size, format)
  const dimensions = await readImageDimensions(blob, format)
  if (!dimensions?.width || !dimensions.height) throw new Error(invalidImage)
  validateDimensions(dimensions)
  signal?.throwIfAborted()

  return { file, blob, format, ...dimensions }
}

export async function openImage(file: File, signal?: AbortSignal): Promise<OpenImage> {
  const { blob, format } = await validateImage(file, signal)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(blob)
  } catch {
    throw new Error(invalidImage)
  }

  const { width, height } = bitmap
  try {
    signal?.throwIfAborted()
    // The decoded dimensions reflect EXIF orientation and are checked again.
    validateDimensions({ width, height })
    return { file, blob, bitmap, format, width, height }
  } catch (error) {
    bitmap.close()
    throw error
  }
}

function canvasBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  format: ImageFormat,
  quality?: number,
) {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: format, quality })
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality))
}

export function supportsImageOutput(format: ImageFormat) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  try {
    return canvas.toDataURL(format).startsWith(`data:${format};`)
  } finally {
    canvas.width = canvas.height = 0
  }
}

async function withEncoder<T>(
  image: OpenImage,
  dimensions: Dimensions,
  options: Pick<EncodeOptions, 'format' | 'background'>,
  run: (encode: (quality: number) => Promise<Blob>) => Promise<T>,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted()
  validateDimensions(dimensions)
  const canvas =
    typeof document === 'undefined'
      ? new OffscreenCanvas(dimensions.width, dimensions.height)
      : document.createElement('canvas')
  canvas.width = dimensions.width
  canvas.height = dimensions.height

  try {
    const context = canvas.getContext('2d', { alpha: options.format !== 'image/jpeg' })
    if (!context || !('drawImage' in context))
      throw new Error('Canvas is unavailable in this browser.')
    if (options.format === 'image/jpeg') {
      context.fillStyle = '#ffffff'
      if (options.background) context.fillStyle = options.background
      context.fillRect(0, 0, dimensions.width, dimensions.height)
    }
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image.bitmap, 0, 0, dimensions.width, dimensions.height)

    return await run(async (quality) => {
      signal?.throwIfAborted()
      if (!Number.isFinite(quality) || quality < 1 || quality > 100) {
        throw new Error('Enter a quality from 1 to 100.')
      }
      const value = imageFormats[options.format].quality ? quality / 100 : undefined
      const blob = await canvasBlob(canvas, options.format, value).catch(() => null)
      signal?.throwIfAborted()
      if (!blob?.size) throw new Error(`Encoding failed. Try a smaller image. ${dimensionsLimit}`)
      if (blob.type !== options.format) {
        throw new Error(
          `This browser cannot export ${imageFormats[options.format].label}. Choose another format.`,
        )
      }
      return blob
    })
  } finally {
    canvas.width = canvas.height = 0
  }
}

export async function encodeImage(
  image: OpenImage,
  options: EncodeOptions,
  dimensions: Dimensions = image,
  signal?: AbortSignal,
): Promise<ImageResult> {
  const blob = await withEncoder(
    image,
    dimensions,
    options,
    (encode) => encode(options.quality),
    signal,
  )
  return {
    blob,
    format: options.format,
    width: dimensions.width,
    height: dimensions.height,
    quality: imageFormats[options.format].quality ? options.quality : undefined,
  }
}

export function resizeImage(
  image: OpenImage,
  dimensions: Dimensions,
  options: EncodeOptions,
  allowUpscale: boolean,
  signal?: AbortSignal,
) {
  validateResize(image, dimensions, allowUpscale)
  return encodeImage(image, options, dimensions, signal)
}

export async function estimateOutput(
  image: OpenImage,
  options: EncodeOptions,
  signal?: AbortSignal,
) {
  const sample = fitDimensions(image, { width: 768, height: 768 }, false)
  const { blob } = await encodeImage(image, options, sample, signal)
  return Math.round((blob.size * image.width * image.height) / (sample.width * sample.height))
}

export const maxTargetResizePasses = 5

function yieldBeforeEncode() {
  if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined')
    return new Promise<void>((resolve) => setTimeout(resolve, 0))
  // Give Chromium a frame between consecutive encodes. The timer covers hidden tabs.
  return new Promise<void>((resolve) => {
    const frame = requestAnimationFrame(() => {
      window.clearTimeout(timer)
      resolve()
    })
    const timer = window.setTimeout(() => {
      cancelAnimationFrame(frame)
      resolve()
    }, 100)
  })
}

export async function compressToTarget(
  image: OpenImage,
  format: LossyImageFormat,
  limit: number,
  reduceDimensions: boolean,
  signal?: AbortSignal,
): Promise<ImageResult> {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Enter a valid file size limit.')
  let dimensions = { width: image.width, height: image.height }
  let smallest: ImageResult | undefined
  const lastPass = reduceDimensions ? maxTargetResizePasses : 0

  for (let pass = 0; pass <= lastPass; pass++) {
    const { output, quality } = await withEncoder(
      image,
      dimensions,
      { format },
      (encode) =>
        searchQuality(async (quality) => {
          await yieldBeforeEncode()
          return encode(quality)
        }, limit),
      signal,
    )
    const result = { blob: output, ...dimensions, format, quality, limit }
    if (output.size <= limit) return result
    if (!smallest || output.size < smallest.blob.size) smallest = result

    const longestSide = Math.max(dimensions.width, dimensions.height)
    if (longestSide === 1) break
    const factor = Math.min(0.8, Math.max(0.25, Math.sqrt(limit / output.size) * 0.9))
    dimensions = scaleDimensions(dimensions, Math.min(factor, (longestSide - 1) / longestSide))
  }

  if (!smallest) throw new Error('No encoded result is available.')
  return smallest
}
