import jsQR from 'jsqr'
import { parseVietQR } from './parse'
import type { DecodeOptions, ImageDataLike, QRToTextResult } from './types'

function toClamped(data: ImageDataLike['data']): Uint8ClampedArray {
  if (data instanceof Uint8ClampedArray)
    return data
  if (data instanceof Uint8Array)
    return new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength)
  return Uint8ClampedArray.from(data)
}

/** Shrink an RGBA image by an integer factor, averaging each block. */
function downscale(src: Uint8ClampedArray, width: number, height: number, factor: number) {
  const w = Math.floor(width / factor)
  const h = Math.floor(height / factor)
  const out = new Uint8ClampedArray(w * h * 4)
  const area = factor * factor
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let dy = 0; dy < factor; dy++) {
        let i = ((y * factor + dy) * width + x * factor) * 4
        for (let dx = 0; dx < factor; dx++, i += 4) {
          r += src[i]
          g += src[i + 1]
          b += src[i + 2]
        }
      }
      const o = (y * w + x) * 4
      out[o] = r / area
      out[o + 1] = g / area
      out[o + 2] = b / area
      out[o + 3] = 255
    }
  }
  return { data: out, width: w, height: h }
}

/**
 * Find and read a QR code in raw RGBA pixels (`ImageData` or anything shaped like it).
 * Works in every runtime. Returns `null` when no QR code is found.
 */
export function decodeImageData(image: ImageDataLike, options: DecodeOptions = {}): QRToTextResult | null {
  const { tryInvert = true, tryDownscale = true } = options
  const { width, height } = image
  if (!width || !height)
    throw new TypeError('Image has no pixels')
  const pixels = toClamped(image.data)
  if (pixels.length < width * height * 4)
    throw new TypeError(`Expected ${width * height * 4} RGBA bytes, got ${pixels.length}`)

  const attempts: { data: Uint8ClampedArray; width: number; height: number; scale: number }[] = [
    { data: pixels, width, height, scale: 1 },
  ]
  if (tryDownscale) {
    for (const factor of [2, 3, 4]) {
      if (Math.min(width, height) / factor >= 200)
        attempts.push({ ...downscale(pixels, width, height, factor), scale: factor })
    }
  }

  for (const attempt of attempts) {
    const code = jsQR(attempt.data, attempt.width, attempt.height, {
      inversionAttempts: tryInvert ? 'attemptBoth' : 'dontInvert',
    })
    if (code && code.data) {
      const scale = (p: { x: number; y: number }) => ({ x: p.x * attempt.scale, y: p.y * attempt.scale })
      return {
        text: code.data,
        data: parseVietQR(code.data, options),
        location: {
          topLeft: scale(code.location.topLeftCorner),
          topRight: scale(code.location.topRightCorner),
          bottomLeft: scale(code.location.bottomLeftCorner),
          bottomRight: scale(code.location.bottomRightCorner),
        },
      }
    }
  }
  return null
}
