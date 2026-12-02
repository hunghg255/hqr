import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeImageData, qrToText } from '../src/node'
import { buildVietQR, renderJPEG, renderPNG, renderPixels } from './utils'

const raw = buildVietQR({ bin: '970418', account: '21510001234567', amount: '125000', purpose: 'Chuyen tien an trua', name: 'TRAN THI B' })

describe('decode', () => {
  it('reads RGBA pixels', () => {
    const result = decodeImageData(renderPixels(raw))
    expect(result?.text).toBe(raw)
    expect(result?.data.bank?.shortName).toBe('BIDV')
    expect(result?.data.amount).toBe('125000')
  })

  it('reads inverted QR codes', () => {
    const img = renderPixels(raw)
    for (let i = 0; i < img.data.length; i += 4)
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 - img.data[i]
    expect(decodeImageData(img)?.text).toBe(raw)
  })

  it('reads PNG bytes', async () => {
    expect((await qrToText(renderPNG(raw)))?.text).toBe(raw)
  })

  it('reads JPEG bytes', async () => {
    expect((await qrToText(renderJPEG(raw)))?.data.accountNumber).toBe('21510001234567')
  })

  it('reads a large image (downscale)', async () => {
    expect((await qrToText(renderPNG(raw, 40)))?.text).toBe(raw)
  })

  it('reads a file path', async () => {
    const dir = fileURLToPath(new URL('./output/', import.meta.url))
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}vietqr.png`, renderPNG(raw))
    const result = await qrToText(`${dir}vietqr.png`)
    expect(result?.data.isVietQR).toBe(true)
    expect(result?.data.description).toBe('Chuyen tien an trua')
  })

  it('returns null when there is no QR', () => {
    expect(decodeImageData({ data: new Uint8Array(300 * 300 * 4).fill(255), width: 300, height: 300 })).toBeNull()
  })

  it('rejects unsupported formats', async () => {
    await expect(qrToText(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow('Unsupported image format')
  })
})
