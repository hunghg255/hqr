/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), which EMVCo / VietQR uses for tag 63.
 */
export function crc16(input: string): string {
  let crc = 0xFFFF
  const bytes = new TextEncoder().encode(input)
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++)
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}
