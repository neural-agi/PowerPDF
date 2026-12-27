export const chunkBytes = 256 * 1024

export type ExportMode = 'save' | 'share'

export interface AndroidExportBridge {
  begin(options: { name: string; mime: string; size: number; mode: ExportMode }): Promise<{
    cancelled?: boolean
    binary?: boolean
  }>
  append(options: { data: string }): Promise<void>
  finish(): Promise<void>
  abort(): Promise<void>
}

export interface BinaryExportPort {
  postMessage(data: ArrayBuffer): void
  onmessage: ((event: MessageEvent<string>) => void) | null
}

function postChunk(port: BinaryExportPort, data: ArrayBuffer) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      port.onmessage = null
      reject(new Error('The Android export stopped responding.'))
    }, 30_000)
    port.onmessage = ({ data: reply }) => {
      clearTimeout(timeout)
      port.onmessage = null
      if (reply === 'ok') resolve()
      else reject(new Error('Android could not write the export.'))
    }
    try {
      port.postMessage(data)
    } catch (error) {
      clearTimeout(timeout)
      port.onmessage = null
      reject(error)
    }
  })
}

function encodeChunk(bytes: Uint8Array) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
  return btoa(binary)
}

export async function exportToAndroid(
  bridge: AndroidExportBridge,
  port: BinaryExportPort | undefined,
  blob: Blob,
  name: string,
  mode: ExportMode,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted()
  const response = await bridge.begin({ name, mime: blob.type, size: blob.size, mode })
  if (response.cancelled) return false
  try {
    for (let start = 0; start < blob.size; start += chunkBytes) {
      signal?.throwIfAborted()
      const data = await blob.slice(start, start + chunkBytes).arrayBuffer()
      signal?.throwIfAborted()
      if (response.binary && port) await postChunk(port, data)
      else await bridge.append({ data: encodeChunk(new Uint8Array(data)) })
    }
    signal?.throwIfAborted()
    await bridge.finish()
    return true
  } catch (error) {
    await bridge.abort().catch(() => {})
    throw error
  }
}
