import { Buffer } from 'node:buffer'
import { encode } from 'hqr'
import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'
import { crc16 } from '../src/crc'

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`

export function buildVietQR(opts: { bin: string; account: string; amount?: string; purpose?: string; name?: string; service?: string }) {
  const beneficiary = tlv('00', opts.bin) + tlv('01', opts.account)
  let s = tlv('00', '01')
    + tlv('01', opts.amount ? '12' : '11')
    + tlv('38', tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', opts.service ?? 'QRIBFTTA'))
    + tlv('53', '704')
  if (opts.amount)
    s += tlv('54', opts.amount)
  s += tlv('58', 'VN')
  if (opts.name)
    s += tlv('59', opts.name)
  if (opts.purpose)
    s += tlv('62', tlv('08', opts.purpose))
  s += '6304'
  return s + crc16(s)
}

/** Render text as a QR code into RGBA pixels. */
export function renderPixels(text: string, scale = 8, border = 4) {
  const { data, size } = encode(text, { ecc: 'M', border: 0 })
  const width = (size + border * 2) * scale
  const pixels = new Uint8Array(width * width * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!data[y][x])
        continue
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + border) * scale + dy) * width + (x + border) * scale + dx) * 4
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0
        }
      }
    }
  }
  return { data: pixels, width, height: width }
}

export function renderPNG(text: string, scale?: number) {
  const img = renderPixels(text, scale)
  const png = new PNG({ width: img.width, height: img.height })
  png.data = Buffer.from(img.data)
  return PNG.sync.write(png)
}

export function renderJPEG(text: string, scale?: number) {
  const img = renderPixels(text, scale)
  return jpeg.encode({ data: Buffer.from(img.data), width: img.width, height: img.height }, 80).data
}
