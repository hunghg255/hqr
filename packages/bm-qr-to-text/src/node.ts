import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'
import { base64ToBytes, isBase64Image } from './base64'
import { decodeImageData } from './decode'
import type { DecodeOptions, ImageDataLike, QRToTextResult } from './types'

export { decodeImageData } from './decode'
export { formatVietQR, NAPAS_GUID, parseTLV, parseVietQR, verifyCRC } from './parse'
export { BANKS, findBankByBin } from './banks'
export type { VietQRBank } from './banks'
export { crc16 } from './crc'
export { base64ToBytes, isBase64Image } from './base64'
export * from './types'

export type NodeImageInput = string | URL | Uint8Array | ArrayBuffer | ImageDataLike

function isPNG(b: Uint8Array) {
  return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47
}
function isJPEG(b: Uint8Array) {
  return b[0] === 0xFF && b[1] === 0xD8
}

/**
 * Decode PNG or JPEG bytes into RGBA pixels.
 * For other formats (WebP, HEIC…) convert first, e.g. with `sharp(...).ensureAlpha().raw()`, and pass the pixels as `ImageDataLike`.
 */
export function decodeImageBuffer(input: Uint8Array | ArrayBuffer): ImageDataLike {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (isPNG(bytes)) {
    const png = PNG.sync.read(buffer)
    return { data: png.data, width: png.width, height: png.height }
  }
  if (isJPEG(bytes)) {
    const img = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024 })
    return { data: img.data, width: img.width, height: img.height }
  }
  throw new TypeError('Unsupported image format: only PNG and JPEG are supported. Pass RGBA pixels (ImageDataLike) for other formats.')
}

/**
 * Read a QR code from an image in Node.js: file path, `file:` URL, base64 / data URL, PNG/JPEG bytes or RGBA pixels.
 * Returns `null` when no QR code is found.
 */
export async function qrToText(input: NodeImageInput, options?: DecodeOptions): Promise<QRToTextResult | null> {
  let image: ImageDataLike
  if (typeof input === 'string' && isBase64Image(input))
    image = decodeImageBuffer(base64ToBytes(input))
  else if (typeof input === 'string' || input instanceof URL)
    image = decodeImageBuffer(await readFile(input))
  else if (input instanceof Uint8Array || input instanceof ArrayBuffer)
    image = decodeImageBuffer(input)
  else
    image = input
  return decodeImageData(image, options)
}
