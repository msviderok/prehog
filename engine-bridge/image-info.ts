export type ImageInfo = { type: 'png' | 'jpg' | 'webp'; width: number; height: number }

/**
 * Reads the type and pixel size of a complete PNG, JPEG or WebP file. Returns null for anything else,
 * including truncated files, so the upload action never stores a broken image.
 */
export function imageInfo(image: Uint8Array): ImageInfo | null {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength)
  const ascii = (at: number, text: string) =>
    at + text.length <= image.length && [...text].every((char, i) => image[at + i] === char.charCodeAt(0))
  if (image.length > 24 && ascii(1, 'PNG\r\n\x1a\n') && image[0] === 0x89 && ascii(12, 'IHDR')) {
    return completePng(image, view) ? { type: 'png', width: view.getUint32(16), height: view.getUint32(20) } : null
  }
  if (image.length > 4 && image[0] === 0xff && image[1] === 0xd8) {
    if (image[image.length - 2] !== 0xff || image[image.length - 1] !== 0xd9) return null
    for (let at = 2; at + 9 < image.length;) {
      if (image[at] !== 0xff) return null
      const marker = image[at + 1]!
      const length = view.getUint16(at + 2)
      // SOF0–SOF15 except DHT (C4), JPG (C8) and DAC (CC) carry the frame size.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: 'jpg', width: view.getUint16(at + 7), height: view.getUint16(at + 5) }
      }
      at += 2 + length
    }
    return null
  }
  if (image.length > 30 && ascii(0, 'RIFF') && ascii(8, 'WEBP')) {
    if (view.getUint32(4, true) !== image.length - 8) return null
    if (ascii(12, 'VP8X')) {
      const width = 1 + (view.getUint32(24, true) & 0xffffff)
      const height = 1 + (view.getUint32(27, true) & 0xffffff)
      return { type: 'webp', width, height }
    }
    if (ascii(12, 'VP8L')) {
      const bits = view.getUint32(21, true)
      return { type: 'webp', width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
    }
    if (ascii(12, 'VP8 ')) {
      return { type: 'webp', width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff }
    }
  }
  return null
}

function completePng(image: Uint8Array, view: DataView) {
  let hasPixels = false
  for (let offset = 8; offset + 12 <= image.length;) {
    const length = view.getUint32(offset)
    const type = view.getUint32(offset + 4)
    const end = offset + 12 + length
    if (end > image.length) return false
    if (type === 0x49444154 && length > 0) hasPixels = true // IDAT
    if (type === 0x49454e44) return hasPixels && length === 0 && end === image.length // IEND
    offset = end
  }
  return false
}
