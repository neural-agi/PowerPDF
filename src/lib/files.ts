import { imageFormats, type ImageFormat } from '../types/image'

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const unit = bytes >= 1024 ** 2 ? 'MiB' : 'KiB'
  const value = bytes / (unit === 'MiB' ? 1024 ** 2 : 1024)
  return `${new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value)} ${unit}`
}

export function percentageReduction(original: number, output: number) {
  return Math.round((1 - output / original) * 1000) / 10
}

export function outputFilename(name: string, format: ImageFormat, suffix: string) {
  const stem = name.replace(/\.[^.]+$/, '') || 'image'
  return `${stem}-${suffix}.${imageFormats[format].extension}`
}
