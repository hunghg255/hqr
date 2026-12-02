import { base64ToBytes, isBase64Image } from './base64'
import { decodeImageData } from './decode'
import type { DecodeOptions, ImageDataLike, QRToTextResult } from './types'

export type BrowserImageInput =
  | ImageDataLike
  | Blob
  | File
  | ArrayBuffer
  | Uint8Array
  | string
  | ImageBitmap
  | HTMLImageElement
  | HTMLCanvasElement
  | HTMLVideoElement
  | OffscreenCanvas

function isImageDataLike(input: unknown): input is ImageDataLike {
  return typeof input === 'object' && input !== null
    && 'data' in input && 'width' in input && 'height' in input
    && typeof (input as any).width === 'number'
}

async function loadSource(input: Exclude<BrowserImageInput, ImageDataLike>): Promise<CanvasImageSource & { width: number; height: number } | { source: CanvasImageSource; width: number; height: number }> {
  if (typeof input === 'string' && isBase64Image(input))
    return createImageBitmap(new Blob([base64ToBytes(input) as BlobPart]))
  if (typeof input === 'string') {
    const res = await fetch(input)
    if (!res.ok)
      throw new Error(`Cannot load image ${input}: ${res.status}`)
    return createImageBitmap(await res.blob())
  }
  if (input instanceof ArrayBuffer || input instanceof Uint8Array)
    return createImageBitmap(new Blob([input as BlobPart]))
  if (typeof Blob !== 'undefined' && input instanceof Blob)
    return createImageBitmap(input)
  if (typeof HTMLImageElement !== 'undefined' && input instanceof HTMLImageElement) {
    if (!input.complete)
      await input.decode()
    return { source: input, width: input.naturalWidth, height: input.naturalHeight }
  }
  if (typeof HTMLVideoElement !== 'undefined' && input instanceof HTMLVideoElement)
    return { source: input, width: input.videoWidth, height: input.videoHeight }
  return input as ImageBitmap
}

/**
 * Read pixels of any browser image source into `ImageData`.
 */
export async function toImageData(input: BrowserImageInput): Promise<ImageDataLike> {
  if (isImageDataLike(input))
    return input
  const loaded = await loadSource(input as Exclude<BrowserImageInput, ImageDataLike>)
  const source = 'source' in loaded ? loaded.source : loaded
  const { width, height } = loaded
  const canvas: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height })
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
  if (!ctx)
    throw new Error('Canvas 2D context is not available')
  ctx.drawImage(source, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

/**
 * Read a QR code from an image in the browser (File, Blob, URL, base64 / data URL, `<img>`, `<canvas>`, `<video>`, ImageData…).
 * Returns `null` when no QR code is found.
 */
export async function qrToText(input: BrowserImageInput, options?: DecodeOptions): Promise<QRToTextResult | null> {
  return decodeImageData(await toImageData(input), options)
}
