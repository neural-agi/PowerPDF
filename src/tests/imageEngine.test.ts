import { describe, expect, it, vi } from 'vitest'
import {
  fitDimensions,
  resizeByAxis,
  scaleDimensions,
  validateDimensions,
  validateResize,
} from '../features/images/dimensions'
import { maxQualitySearchEncodes, searchQuality, targetBytes } from '../features/images/targetSize'
import { readImageDimensions } from '../features/images/imageHeaders'

describe('resize geometry', () => {
  const source = { width: 1200, height: 800 }

  it('locks either edited axis to the source ratio', () => {
    expect(resizeByAxis(source, 'width', 601)).toEqual({ width: 601, height: 401 })
    expect(resizeByAxis(source, 'height', 300)).toEqual({ width: 450, height: 300 })
    expect(resizeByAxis(source, 'width', 1)).toEqual({ width: 1, height: 1 })
  })

  it('scales percentages and fits presets without upscaling by default', () => {
    expect(scaleDimensions(source, 0.25)).toEqual({ width: 300, height: 200 })
    expect(fitDimensions(source, { width: 640, height: 480 }, false)).toEqual({
      width: 640,
      height: 427,
    })
    expect(fitDimensions(source, { width: 1920, height: 1080 }, false)).toEqual(source)
    expect(fitDimensions(source, { width: 1920, height: 1080 }, true)).toEqual({
      width: 1620,
      height: 1080,
    })
  })

  it('enforces whole pixels, side and area caps, and the upscaling flag', () => {
    expect(() => validateDimensions({ width: 1.5, height: 100 })).toThrow(/whole pixel/)
    expect(() => validateDimensions({ width: 8193, height: 1 })).toThrow(/8,192/)
    expect(() => validateDimensions({ width: 8192, height: 8192 })).toThrow(/32 megapixels/)
    expect(() => validateDimensions({ width: 8192, height: 1 })).not.toThrow()
    expect(() => validateResize(source, { width: 1201, height: 800 }, false)).toThrow(/upscaling/)
    expect(() => validateResize(source, { width: 1201, height: 800 }, true)).not.toThrow()
  })
})

describe('target bytes and quality search', () => {
  it('uses decimal units and rounds a maximum down to a whole byte', () => {
    expect(targetBytes('20', 'KB')).toBe(20_000)
    expect(targetBytes('1', 'MB')).toBe(1_000_000)
    expect(targetBytes('0.0019', 'KB')).toBe(1)
    expect(() => targetBytes('', 'MB')).toThrow(/at least 1 byte/)
    expect(() => targetBytes('1e60', 'MB')).toThrow()
  })

  it('terminates within the bound and finds an exact fit if available', async () => {
    const encode = vi.fn(async (quality: number) => ({ size: 1000 + quality * 100 }))
    const result = await searchQuality(encode, 5300)
    expect(result).toEqual({ output: { size: 5300 }, quality: 43 })
    expect(encode.mock.calls.length).toBeLessThanOrEqual(maxQualitySearchEncodes)
    expect(new Set(encode.mock.calls.flat()).size).toBe(encode.mock.calls.length)
  })

  it('handles a constant encoder and an unreachable target', async () => {
    const encode = vi.fn(async () => ({ size: 20_001 }))
    const result = await searchQuality(encode, 20_000)
    expect(result.output.size).toBeGreaterThan(20_000)
    expect(encode).toHaveBeenCalledTimes(2)
  })

  it('returns quality 100 immediately when the first result fits exactly', async () => {
    const encode = vi.fn(async () => ({ size: 20_000 }))
    expect((await searchQuality(encode, 20_000)).quality).toBe(100)
    expect(encode).toHaveBeenCalledTimes(1)
  })
})

describe('metadata preflight', () => {
  it('reads PNG dimensions before allocating decoded pixels', async () => {
    const bytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 32, 1, 0, 0, 0, 1,
    ])
    const dimensions = await readImageDimensions(new Blob([bytes]), 'image/png')
    expect(dimensions).toEqual({ width: 8193, height: 1 })
    expect(() => validateDimensions(dimensions!)).toThrow(/8,192/)
  })

  it('rejects a truncated dimensions header', async () => {
    const bytes = new Uint8Array([255, 216, 255, 224, 255, 255, 1])
    expect(await readImageDimensions(new Blob([bytes]), 'image/jpeg')).toBeUndefined()
  })
})

describe('WebP header variants', () => {
  function webpHeader(chunk: string, payload: number[]) {
    const riff = new Uint8Array(20 + payload.length)
    const data = new DataView(riff.buffer)
    riff.set(new TextEncoder().encode('RIFF'))
    data.setUint32(4, riff.length - 8, true)
    riff.set(new TextEncoder().encode(`WEBP${chunk}`), 8)
    data.setUint32(16, payload.length, true)
    riff.set(payload, 20)
    return new Blob([riff])
  }

  it.each([
    ['VP8 ', [0, 0, 0, 0x9d, 1, 0x2a, 0x40, 1, 0xf0, 0]],
    ['VP8L', [0x2f, 0x3f, 0xc1, 0x3b, 0]],
    ['VP8X', [0, 0, 0, 0, 0x3f, 1, 0, 0xef, 0, 0]],
  ] as const)('reads %s before decoding pixels', async (chunk, payload) => {
    expect(await readImageDimensions(webpHeader(chunk, [...payload]), 'image/webp')).toEqual({
      width: 320,
      height: 240,
    })
  })
})
