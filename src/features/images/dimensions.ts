import type { Dimensions } from '../../types/image'
import { imageLimits } from '../../app/platform'

export const maxSide = imageLimits.side
export const maxPixels = imageLimits.pixels
export const dimensionsLimit = `Use up to ${maxSide.toLocaleString('en-US')} pixels per side and ${maxPixels / 1_000_000} megapixels total.`

export function validateDimensions({ width, height }: Dimensions) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Enter a width and height of at least 1 whole pixel.')
  }
  if (width > maxSide || height > maxSide || width * height > maxPixels) {
    throw new Error(dimensionsLimit)
  }
}

export function scaleDimensions({ width, height }: Dimensions, factor: number): Dimensions {
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
}

export function resizeByAxis(source: Dimensions, axis: keyof Dimensions, pixels: number) {
  return scaleDimensions(source, pixels / source[axis])
}

export function fitDimensions(source: Dimensions, bounds: Dimensions, allowUpscale: boolean) {
  const factor = Math.min(bounds.width / source.width, bounds.height / source.height)
  return scaleDimensions(source, allowUpscale ? factor : Math.min(1, factor))
}

export function validateResize(source: Dimensions, output: Dimensions, allowUpscale: boolean) {
  validateDimensions(output)
  if (!allowUpscale && (output.width > source.width || output.height > source.height)) {
    throw new Error('Enable upscaling or enter dimensions within the original size.')
  }
}
