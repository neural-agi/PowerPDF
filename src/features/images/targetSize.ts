const minQuality = 1
const maxQuality = 100
export const maxQualitySearchEncodes = 9

export async function searchQuality<T extends { size: number }>(
  encode: (quality: number) => Promise<T>,
  targetBytes: number,
) {
  const highest = await encode(maxQuality)
  if (highest.size <= targetBytes) return { output: highest, quality: maxQuality }

  const lowest = await encode(minQuality)
  if (lowest.size > targetBytes) {
    return highest.size < lowest.size
      ? { output: highest, quality: maxQuality }
      : { output: lowest, quality: minQuality }
  }

  let best = { output: lowest, quality: minQuality }
  let low = minQuality + 1
  let high = maxQuality - 1
  for (let attempt = 2; low <= high && attempt < maxQualitySearchEncodes; attempt++) {
    const quality = Math.floor((low + high) / 2)
    const output = await encode(quality)
    if (output.size <= targetBytes) {
      best = { output, quality }
      low = quality + 1
    } else {
      high = quality - 1
    }
  }
  return best
}

export type TargetUnit = 'KB' | 'MB'
export const targetUnits = { KB: 1000, MB: 1_000_000 } as const

export function targetBytes(value: string, unit: TargetUnit) {
  const bytes = Math.floor(Number(value) * targetUnits[unit])
  if (!Number.isSafeInteger(bytes) || bytes < 1) {
    throw new Error('Enter a maximum file size of at least 1 byte.')
  }
  return bytes
}
