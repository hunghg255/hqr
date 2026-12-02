import type { VietQRBank } from './banks'

/** Anything shaped like the DOM `ImageData`: RGBA pixels, row by row. */
export interface ImageDataLike {
  data: Uint8ClampedArray | Uint8Array | ArrayLike<number>
  width: number
  height: number
}

/** One EMVCo TLV field (ID + length + value), sub-fields parsed where the spec has them. */
export interface EMVField {
  id: string
  length: number
  value: string
  children?: EMVField[]
}

export interface VietQRAdditionalData {
  /** 62.01 */
  billNumber?: string
  /** 62.02 */
  mobileNumber?: string
  /** 62.03 */
  storeLabel?: string
  /** 62.04 */
  loyaltyNumber?: string
  /** 62.05 */
  referenceLabel?: string
  /** 62.06 */
  customerLabel?: string
  /** 62.07 */
  terminalLabel?: string
  /** 62.08 – payment content (nội dung chuyển khoản) */
  purpose?: string
  /** 62.09 */
  consumerDataRequest?: string
}

export type VietQRService = 'account' | 'card' | 'unknown'

export interface VietQRData {
  /** Text read from the QR code, untouched */
  raw: string
  /** `true` when the payload is a NAPAS VietQR transfer (GUID A000000727) */
  isVietQR: boolean
  /** 00 – Payload format indicator, always `01` */
  payloadFormat?: string
  /** 01 – `static` (11, reusable) or `dynamic` (12, one-time with amount) */
  initiationMethod?: 'static' | 'dynamic'
  /** 38.00 – Globally unique identifier, `A000000727` for NAPAS */
  guid?: string
  /** 38.01.00 – Bank BIN / acquirer ID, e.g. `970436` */
  bankBin?: string
  /** Bank looked up from `bankBin` */
  bank?: VietQRBank
  /** 38.01.01 – Account number or card number */
  accountNumber?: string
  /** 38.02 – Raw service code, `QRIBFTTA` (to account) or `QRIBFTTC` (to card) */
  serviceCode?: string
  /** `account` / `card` from `serviceCode` */
  service?: VietQRService
  /** 52 – Merchant category code */
  merchantCategoryCode?: string
  /** 53 – ISO 4217 numeric currency, `704` = VND */
  currency?: string
  /** 54 – Amount as written in the QR */
  amount?: string
  /** 55 / 56 / 57 – Tip or convenience fee */
  tip?: { indicator?: string; fixed?: string; percentage?: string }
  /** 58 – Country code, `VN` */
  country?: string
  /** 59 – Merchant / beneficiary name */
  merchantName?: string
  /** 60 – Merchant city */
  merchantCity?: string
  /** 61 – Postal code */
  postalCode?: string
  /** 62.08 shortcut: payment content (nội dung chuyển khoản) */
  description?: string
  /** 62 – Additional data */
  additionalData?: VietQRAdditionalData
  /** 63 – CRC written in the QR */
  crc?: string
  /** `true` when the CRC in the QR matches the content */
  crcValid: boolean
  /** All top-level fields, in order */
  fields: EMVField[]
}

export interface ParseVietQROptions {
  /** Bank list used to resolve `bankBin`. Defaults to the built-in `BANKS`. */
  banks?: VietQRBank[]
}

export interface DecodeOptions extends ParseVietQROptions {
  /**
   * Also try inverted colours (light QR on dark background).
   *
   * @default true
   */
  tryInvert?: boolean
  /**
   * Retry on smaller copies of large photos, which often helps jsQR.
   *
   * @default true
   */
  tryDownscale?: boolean
}

export interface QRToTextResult {
  /** Text inside the QR code */
  text: string
  /** Parsed VietQR / EMVCo data. Check `data.isVietQR` before using bank fields. */
  data: VietQRData
  /** Corner points of the QR in the source image */
  location: {
    topLeft: { x: number; y: number }
    topRight: { x: number; y: number }
    bottomLeft: { x: number; y: number }
    bottomRight: { x: number; y: number }
  }
}
