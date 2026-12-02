import { BANKS, findBankByBin } from './banks'
import { crc16 } from './crc'
import type { EMVField, ParseVietQROptions, VietQRAdditionalData, VietQRData, VietQRService } from './types'

export const NAPAS_GUID = 'A000000727'

/** Fields whose value is itself a list of TLV fields. */
function isTemplate(id: string): boolean {
  const n = Number(id)
  // 26-51 merchant account information, 62 additional data, 64 language template, 80-99 unreserved
  return (n >= 26 && n <= 51) || n === 62 || n === 64 || (n >= 80 && n <= 99)
}

/**
 * Split an EMVCo string into TLV fields. Returns `undefined` when the string is not valid TLV.
 */
export function parseTLV(input: string, nested = true): EMVField[] | undefined {
  const chars = Array.from(input)
  const fields: EMVField[] = []
  let i = 0
  while (i < chars.length) {
    if (i + 4 > chars.length)
      return undefined
    const id = chars.slice(i, i + 2).join('')
    const lenStr = chars.slice(i + 2, i + 4).join('')
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lenStr))
      return undefined
    const length = Number(lenStr)
    if (i + 4 + length > chars.length)
      return undefined
    const value = chars.slice(i + 4, i + 4 + length).join('')
    const field: EMVField = { id, length, value }
    if (nested && isTemplate(id)) {
      const children = parseTLV(value, false)
      if (children)
        field.children = children
    }
    fields.push(field)
    i += 4 + length
  }
  return fields
}

function get(fields: EMVField[] | undefined, id: string): EMVField | undefined {
  return fields?.find(f => f.id === id)
}

function serviceFromCode(code?: string): VietQRService | undefined {
  if (!code)
    return undefined
  if (code === 'QRIBFTTA')
    return 'account'
  if (code === 'QRIBFTTC')
    return 'card'
  return 'unknown'
}

/**
 * Check the CRC (tag 63) of an EMVCo string.
 */
export function verifyCRC(raw: string): boolean {
  const match = raw.match(/6304([\dA-F]{4})$/i)
  if (!match)
    return false
  return crc16(raw.slice(0, -4)) === match[1].toUpperCase()
}

/**
 * Parse the text of a Vietnamese bank QR code (VietQR / NAPAS 247, EMVCo format).
 *
 * Text that is not EMVCo (a URL, plain text…) still returns a result with `isVietQR: false`.
 */
export function parseVietQR(raw: string, options: ParseVietQROptions = {}): VietQRData {
  const text = raw.trim()
  const fields = parseTLV(text) ?? []
  const result: VietQRData = {
    raw,
    isVietQR: false,
    crcValid: fields.length > 0 && verifyCRC(text),
    fields,
  }
  if (!fields.length)
    return result

  const value = (id: string) => get(fields, id)?.value

  result.payloadFormat = value('00')
  const method = value('01')
  if (method === '11')
    result.initiationMethod = 'static'
  else if (method === '12')
    result.initiationMethod = 'dynamic'

  // Merchant account information: VietQR uses 38, but look through 26-51 for the NAPAS GUID.
  const merchant = fields.find(f => isTemplate(f.id) && Number(f.id) <= 51 && get(f.children, '00')?.value === NAPAS_GUID)
    ?? get(fields, '38')
  if (merchant?.children) {
    result.guid = get(merchant.children, '00')?.value
    const beneficiary = get(merchant.children, '01')
    const beneficiaryFields = beneficiary ? parseTLV(beneficiary.value, false) : undefined
    if (beneficiary && beneficiaryFields)
      beneficiary.children = beneficiaryFields
    result.bankBin = get(beneficiaryFields, '00')?.value
    result.accountNumber = get(beneficiaryFields, '01')?.value
    result.serviceCode = get(merchant.children, '02')?.value
    result.service = serviceFromCode(result.serviceCode)
    if (result.bankBin)
      result.bank = findBankByBin(result.bankBin, options.banks ?? BANKS)
  }

  result.merchantCategoryCode = value('52')
  result.currency = value('53')
  result.amount = value('54')
  const tipIndicator = value('55')
  if (tipIndicator)
    result.tip = { indicator: tipIndicator, fixed: value('56'), percentage: value('57') }
  result.country = value('58')
  result.merchantName = value('59')
  result.merchantCity = value('60')
  result.postalCode = value('61')

  const additional = get(fields, '62')
  if (additional?.children) {
    const v = (id: string) => get(additional.children, id)?.value
    const data: VietQRAdditionalData = {
      billNumber: v('01'),
      mobileNumber: v('02'),
      storeLabel: v('03'),
      loyaltyNumber: v('04'),
      referenceLabel: v('05'),
      customerLabel: v('06'),
      terminalLabel: v('07'),
      purpose: v('08'),
      consumerDataRequest: v('09'),
    }
    for (const key of Object.keys(data) as (keyof VietQRAdditionalData)[]) {
      if (data[key] === undefined)
        delete data[key]
    }
    result.additionalData = data
    result.description = data.purpose
  }

  result.crc = value('63')
  result.isVietQR = result.guid === NAPAS_GUID && !!result.bankBin && !!result.accountNumber

  // Drop undefined keys to keep the output tidy
  for (const key of Object.keys(result) as (keyof VietQRData)[]) {
    if (result[key] === undefined)
      delete result[key]
  }
  return result
}

const CURRENCIES: Record<string, string> = { 704: 'VND', 840: 'USD' }

/**
 * Turn parsed VietQR data into human-readable lines (Vietnamese labels).
 */
export function formatVietQR(data: VietQRData): string {
  if (!data.isVietQR)
    return data.raw
  const lines: [string, string | undefined][] = [
    ['Ngân hàng', data.bank ? `${data.bank.shortName} - ${data.bank.name} (${data.bankBin})` : data.bankBin],
    [data.service === 'card' ? 'Số thẻ' : 'Số tài khoản', data.accountNumber],
    ['Chủ tài khoản', data.merchantName],
    ['Số tiền', data.amount ? `${Number(data.amount).toLocaleString('vi-VN')} ${CURRENCIES[data.currency ?? ''] ?? data.currency ?? ''}`.trim() : undefined],
    ['Nội dung', data.description],
    ['Loại QR', data.initiationMethod === 'dynamic' ? 'Động (dùng 1 lần)' : data.initiationMethod === 'static' ? 'Tĩnh' : undefined],
    ['CRC', data.crc ? `${data.crc} ${data.crcValid ? '(hợp lệ)' : '(KHÔNG hợp lệ)'}` : undefined],
  ]
  return lines
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')
}
