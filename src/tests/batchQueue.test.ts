import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  BatchQueue,
  batchLimits,
  duplicateKey,
  uniqueOutputName,
} from '../features/images/batchQueue'
import type { ImageOperation } from '../features/images/imageJob'
import type { ImageResult } from '../features/images/imageProcessing'
import { createResultsZip } from '../features/images/zipExport'

const operation: ImageOperation = { kind: 'encode', options: { format: 'image/jpeg', quality: 80 } }
const file = (name: string) => new File(['input'], name, { lastModified: 123 })
const result = (): ImageResult => ({
  blob: new Blob(['jpeg'], { type: 'image/jpeg' }),
  format: 'image/jpeg',
  width: 1,
  height: 1,
})
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('batch queue', () => {
  it('detects repeated selections and allocates Windows-safe collision names', () => {
    expect(duplicateKey(file('photo.png'))).toBe(duplicateKey(file('photo.png')))
    const used = new Set<string>()
    expect(uniqueOutputName('Photo.jpg', used)).toBe('Photo.jpg')
    expect(uniqueOutputName('photo.jpg', used)).toBe('photo (2).jpg')
    expect(uniqueOutputName('../x.jpg', used)).toBe('.._x.jpg')
    const queue = new BatchQueue(async () => result())
    queue.add(file('photo.png'), 'image/png')
    expect(queue.add(file('photo.png'), 'image/png')).toMatch(/Duplicate/)
    expect(queue.items).toHaveLength(1)
  })

  it('keeps concurrency at two, records transitions and continues after a partial failure', async () => {
    let active = 0
    let maximum = 0
    const queue = new BatchQueue(async (input) => {
      active++
      maximum = Math.max(maximum, active)
      await tick()
      active--
      if (input.name === 'bad.png') throw new Error('Encoder failed.')
      return result()
    })
    for (const name of ['a.png', 'bad.png', 'b.png', 'c.png']) queue.add(file(name), 'image/png')
    const statuses: string[] = []
    queue.subscribe(() => statuses.push(...queue.items.map((item) => item.status)))
    await queue.process(operation, 'compressed')
    expect(maximum).toBe(2)
    expect(queue.items.map((item) => item.status)).toEqual([
      'Completed',
      'Failed',
      'Completed',
      'Completed',
    ])
    expect(statuses).toContain('Processing')
    expect(queue.items[1]?.error).toBe('Encoder failed.')
  })

  it('rejects late results after cancellation and removal', async () => {
    const resolves: ((value: ImageResult) => void)[] = []
    const queue = new BatchQueue(() => new Promise((resolve) => resolves.push(resolve)))
    queue.add(file('a.png'), 'image/png')
    queue.add(file('b.png'), 'image/png')
    queue.add(file('c.png'), 'image/png')
    const run = queue.process(operation, 'compressed')
    queue.remove(queue.items[0]!.id)
    queue.cancel()
    resolves.forEach((resolve) => resolve(result()))
    await run
    expect(queue.items.map((item) => item.status)).toEqual(['Cancelled', 'Cancelled'])
    expect(queue.items.every((item) => !item.result)).toBe(true)
  })

  it('retries processing failures and leaves invalid inputs failed', async () => {
    let fail = true
    const queue = new BatchQueue(async () => {
      if (fail) throw new Error('Try again.')
      return result()
    })
    queue.add(file('a.png'), 'image/png')
    queue.add(file('bad.txt'), 'text/plain', 'Unsupported file.')
    await queue.process(operation, 'compressed')
    fail = false
    await queue.process(operation, 'compressed', true)
    expect(queue.items.map((item) => item.status)).toEqual(['Completed', 'Failed'])
    expect(queue.items[0]?.outputName).toBe('a-compressed (2).jpg')
  })

  it('enforces count, input and retained output limits', async () => {
    const queue = new BatchQueue(async () => result(), {
      ...batchLimits,
      files: 2,
      inputBytes: 10,
      outputBytes: 3,
    })
    queue.add(file('a.png'), 'image/png')
    queue.add(file('b.png'), 'image/png')
    expect(queue.add(file('c.png'), 'image/png')).toMatch(/limit/)
    await queue.process(operation, 'compressed')
    expect(queue.items.every((item) => item.error?.includes('Retained output'))).toBe(true)
    queue.clear()
    expect(queue.items).toHaveLength(0)
  })

  it('ZIP includes only completed outputs with collision-safe extensions', async () => {
    const queue = new BatchQueue(async () => result())
    queue.add(file('a.png'), 'image/png')
    queue.add(file('a.webp'), 'image/webp')
    queue.add(file('bad.txt'), 'text/plain', 'Unsupported.')
    await queue.process(operation, 'compressed')
    const blob = await createResultsZip(queue.items, () => {})
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(zip.files)).toEqual(['a-compressed.jpg', 'a-compressed (2).jpg'])
    expect(await zip.file('a-compressed.jpg')!.async('string')).toBe('jpeg')
  })
})
