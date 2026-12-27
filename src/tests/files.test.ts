import { describe, expect, it } from 'vitest'
import { imageType } from '../features/images/imageProcessing'
import { formatBytes, outputFilename, percentageReduction } from '../lib/files'

describe('image signatures', () => {
  it.each([
    [[137, 80, 78, 71, 13, 10, 26, 10], 'image/png'],
    [[255, 216, 255, 224], 'image/jpeg'],
    [[82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80], 'image/webp'],
    [[82, 73, 70, 70], undefined],
    [[71, 73, 70, 56], undefined],
    [[], undefined],
  ])('identifies %j as %s', (bytes, expected) => {
    expect(imageType(Uint8Array.from(bytes))).toBe(expected)
  })
})

describe('file statistics', () => {
  it('formats bytes and binary units', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1536)).toBe('1.5 KiB')
    expect(formatBytes(2 * 1024 ** 2)).toBe('2 MiB')
  })

  it('represents smaller, unchanged, and larger results', () => {
    expect(percentageReduction(1200, 600)).toBe(50)
    expect(percentageReduction(1200, 1200)).toBe(0)
    expect(percentageReduction(1200, 1500)).toBe(-25)
  })

  it('retains the base name when changing the extension', () => {
    expect(outputFilename('photo.edit.webp', 'image/jpeg', 'compressed')).toBe(
      'photo.edit-compressed.jpg',
    )
    expect(outputFilename('photo', 'image/jpeg', 'compressed')).toBe('photo-compressed.jpg')
    expect(outputFilename('.png', 'image/jpeg', 'compressed')).toBe('image-compressed.jpg')
    expect(outputFilename('photo.jpg', 'image/png', 'resized')).toBe('photo-resized.png')
    expect(outputFilename('photo.jpg', 'image/webp', 'converted')).toBe('photo-converted.webp')
  })
})
