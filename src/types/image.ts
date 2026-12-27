export const imageFormats = {
  'image/jpeg': { label: 'JPEG', extension: 'jpg', quality: true },
  'image/png': { label: 'PNG', extension: 'png', quality: false },
  'image/webp': { label: 'WebP', extension: 'webp', quality: true },
} as const

export type ImageFormat = keyof typeof imageFormats
export const allImageFormats = ['image/jpeg', 'image/png', 'image/webp'] as const
export const lossyImageFormats = ['image/jpeg', 'image/webp'] as const
export type LossyImageFormat = (typeof lossyImageFormats)[number]

export interface Dimensions {
  width: number
  height: number
}
