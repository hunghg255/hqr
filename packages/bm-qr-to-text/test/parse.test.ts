import { describe, expect, it } from 'vitest'
import { crc16, formatVietQR, parseVietQR, verifyCRC } from '../src'
import { buildVietQR } from './utils'

describe('crc16', () => {
  it('matches CRC-16/CCITT-FALSE check value', () => {
    expect(crc16('123456789')).toBe('29B1')
  })
})

describe('parseVietQR', () => {
  it('parses a dynamic VietQR transfer', () => {
    const raw = buildVietQR({ bin: '970436', account: '0011001932418', amount: '50000', purpose: 'THANH TOAN DON HANG 123', name: 'NGUYEN VAN A' })
    const data = parseVietQR(raw)
    expect(data.isVietQR).toBe(true)
    expect(data.crcValid).toBe(true)
    expect(data.initiationMethod).toBe('dynamic')
    expect(data.bankBin).toBe('970436')
    expect(data.bank?.shortName).toBe('Vietcombank')
    expect(data.accountNumber).toBe('0011001932418')
    expect(data.service).toBe('account')
    expect(data.amount).toBe('50000')
    expect(data.currency).toBe('704')
    expect(data.country).toBe('VN')
    expect(data.merchantName).toBe('NGUYEN VAN A')
    expect(data.description).toBe('THANH TOAN DON HANG 123')
    expect(formatVietQR(data)).toMatchInlineSnapshot(`
      "Ngân hàng: Vietcombank - Ngân hàng TMCP Ngoại Thương Việt Nam (970436)
      Số tài khoản: 0011001932418
      Chủ tài khoản: NGUYEN VAN A
      Số tiền: 50.000 VND
      Nội dung: THANH TOAN DON HANG 123
      Loại QR: Động (dùng 1 lần)
      CRC: ${data.crc} (hợp lệ)"
    `)
  })

  it('parses a static card QR', () => {
    const data = parseVietQR(buildVietQR({ bin: '970422', account: '9704229200000000', service: 'QRIBFTTC' }))
    expect(data.isVietQR).toBe(true)
    expect(data.initiationMethod).toBe('static')
    expect(data.service).toBe('card')
    expect(data.bank?.code).toBe('MB')
    expect(data.amount).toBeUndefined()
  })

  it('detects a tampered CRC', () => {
    const raw = buildVietQR({ bin: '970415', account: '123456', amount: '10000' })
    const tampered = raw.replace('540510000', '540599000')
    expect(verifyCRC(raw)).toBe(true)
    expect(parseVietQR(tampered).crcValid).toBe(false)
  })

  it('handles non-EMVCo text', () => {
    const data = parseVietQR('https://example.com')
    expect(data.isVietQR).toBe(false)
    expect(data.fields).toEqual([])
    expect(formatVietQR(data)).toBe('https://example.com')
  })

  it('accepts a custom bank list', () => {
    const data = parseVietQR(buildVietQR({ bin: '123456', account: '1' }), {
      banks: [{ bin: '123456', code: 'X', shortName: 'XBank', name: 'X Bank' }],
    })
    expect(data.bank?.shortName).toBe('XBank')
  })
})
