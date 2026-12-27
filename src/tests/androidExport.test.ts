import { describe, expect, it, vi } from 'vitest'
import { chunkBytes, exportToAndroid, type BinaryExportPort } from '../app/android/export'

function bridge(binary = true) {
  return {
    begin: vi.fn(async () => ({ binary, cancelled: false })),
    append: vi.fn(async () => {}),
    finish: vi.fn(async () => {}),
    abort: vi.fn(async () => {}),
  }
}

function binaryPort(reply: 'ok' | 'error' = 'ok') {
  const port: BinaryExportPort = {
    postMessage: vi.fn(() => port.onmessage?.(new MessageEvent('message', { data: reply }))),
    onmessage: null,
  }
  return port
}

const fixture = new Blob([new Uint8Array([0, 128, 255])], { type: 'image/png' })

describe('Android export transfer', () => {
  it('sends bounded binary chunks in order and completes after each acknowledgment', async () => {
    const native = bridge()
    const port = binaryPort()
    const prefix = new Uint8Array(chunkBytes).fill(12)
    const blob = new Blob([prefix, fixture], { type: fixture.type })
    const result = await exportToAndroid(native, port, blob, 'photo.png', 'share')

    expect(result).toBe(true)
    expect(native.begin).toHaveBeenCalledWith({
      name: 'photo.png',
      mime: fixture.type,
      size: blob.size,
      mode: 'share',
    })
    expect(port.postMessage).toHaveBeenNthCalledWith(1, prefix.buffer)
    expect(port.postMessage).toHaveBeenNthCalledWith(2, await fixture.arrayBuffer())
    expect(native.append).not.toHaveBeenCalled()
    expect(native.finish).toHaveBeenCalledOnce()
    expect(port.onmessage).toBeNull()
  })

  it('falls back to bounded base64 when binary transport is unavailable', async () => {
    const native = bridge(false)
    const port = binaryPort()
    expect(await exportToAndroid(native, port, fixture, 'photo.png', 'save')).toBe(true)
    expect(native.append).toHaveBeenCalledExactlyOnceWith({ data: 'AID/' })
    expect(port.postMessage).not.toHaveBeenCalled()
  })

  it('stops before reading a blob when the save picker is cancelled', async () => {
    const native = bridge()
    native.begin.mockResolvedValue({ binary: true, cancelled: true })
    const port = binaryPort()
    expect(await exportToAndroid(native, port, fixture, 'photo.png', 'save')).toBe(false)
    expect(port.postMessage).not.toHaveBeenCalled()
    expect(native.finish).not.toHaveBeenCalled()
    expect(native.abort).not.toHaveBeenCalled()
  })

  it('discards partial output when a native write fails', async () => {
    const native = bridge()
    await expect(
      exportToAndroid(native, binaryPort('error'), fixture, 'photo.png', 'share'),
    ).rejects.toThrow('could not write')
    expect(native.abort).toHaveBeenCalledOnce()
    expect(native.finish).not.toHaveBeenCalled()
  })

  it('aborts the open native destination if the tool closes while the picker is open', async () => {
    const native = bridge()
    const controller = new AbortController()
    native.begin.mockImplementation(async () => {
      controller.abort()
      return { binary: true, cancelled: false }
    })
    const port = binaryPort()
    await expect(
      exportToAndroid(native, port, fixture, 'photo.png', 'save', controller.signal),
    ).rejects.toThrow()
    expect(port.postMessage).not.toHaveBeenCalled()
    expect(native.abort).toHaveBeenCalledOnce()
  })
})
