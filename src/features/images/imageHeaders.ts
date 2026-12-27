import type { Dimensions, ImageFormat } from '../../types/image'

export function imageType(bytes: Uint8Array): ImageFormat | undefined {
  const startsWith = (header: number[], at = 0) =>
    header.every((byte, index) => bytes[at + index] === byte)
  if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png'
  if (startsWith([255, 216, 255])) return 'image/jpeg'
  if (startsWith([82, 73, 70, 70]) && startsWith([87, 69, 66, 80], 8)) return 'image/webp'
}

function jpegDimensions(data: DataView): Dimensions | undefined {
  // Segment lengths include the two length bytes. Skip APP and other metadata segments.
  let offset = 2
  while (offset + 4 <= data.byteLength && data.getUint8(offset++) === 0xff) {
    let marker = data.getUint8(offset++)
    while (marker === 0xff && offset < data.byteLength) marker = data.getUint8(offset++)
    if (marker === 0xda || marker === 0xd9 || offset + 2 > data.byteLength) break
    if (marker === 0x01) continue
    const length = data.getUint16(offset)
    if (length < 2 || offset + length > data.byteLength) break
    // SOF family, excluding the Huffman, JPEG extensions and arithmetic tables.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 8) {
      return { width: data.getUint16(offset + 5), height: data.getUint16(offset + 3) }
    }
    offset += length
  }
}

function webpDimensions(data: DataView): Dimensions | undefined {
  if (data.byteLength < 25) return
  const chunk = data.getUint32(12)
  const chunkSize = data.getUint32(16, true)
  if (chunk === 0x56503858 && chunkSize >= 10 && data.byteLength >= 30) {
    // VP8X stores 24-bit little-endian canvas dimensions minus one.
    const read24 = (offset: number) =>
      data.getUint16(offset, true) + data.getUint8(offset + 2) * 65536
    return { width: read24(24) + 1, height: read24(27) + 1 }
  }
  if (chunk === 0x5650384c && chunkSize >= 5 && data.getUint8(20) === 0x2f) {
    // VP8L packs two 14-bit dimensions minus one after its signature.
    const packed = data.getUint32(21, true)
    return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 0x56503820 && chunkSize >= 10 && data.byteLength >= 30) {
    const keyFrame = data.getUint8(20) % 2 === 0
    if (keyFrame && data.getUint16(23) === 0x9d01 && data.getUint8(25) === 0x2a) {
      return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff }
    }
  }
}

export async function readImageDimensions(
  blob: Blob,
  format: ImageFormat,
): Promise<Dimensions | undefined> {
  const data = new DataView(
    await (format === 'image/jpeg' ? blob : blob.slice(0, 30)).arrayBuffer(),
  )
  if (format === 'image/jpeg') return jpegDimensions(data)
  if (format === 'image/webp') return webpDimensions(data)
  if (data.byteLength >= 24 && data.getUint32(8) === 13 && data.getUint32(12) === 0x49484452) {
    return { width: data.getUint32(16), height: data.getUint32(20) }
  }
}
