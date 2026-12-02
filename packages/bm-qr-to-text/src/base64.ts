const DATA_URL_RE = /^data:([^;,]*)(;[^,]*)?,/i
// Base64 of the PNG / JPEG / GIF / WebP / BMP signatures
const IMAGE_BASE64_RE = /^(?:iVBORw0KGgo|\/9j\/|R0lGOD|UklGR|Qk)/

/**
 * `true` for a data URL (`data:image/png;base64,...`) or a bare base64 string of a PNG / JPEG / GIF / WebP / BMP image.
 */
export function isBase64Image(input: string): boolean {
  const s = input.trim()
  if (DATA_URL_RE.test(s))
    return true
  // A file path has a `.` or `\`, base64 never does
  return s.length >= 32 && IMAGE_BASE64_RE.test(s) && /^[\w+/=\s-]+$/.test(s)
}

/**
 * Decode a data URL or a bare base64 / base64url string into bytes. Whitespace and line breaks are ignored.
 */
export function base64ToBytes(input: string): Uint8Array {
  let s = input.trim()
  const match = s.match(DATA_URL_RE)
  if (match) {
    s = s.slice(match[0].length)
    if (!/;base64/i.test(match[2] ?? ''))
      return new TextEncoder().encode(decodeURIComponent(s))
  }
  s = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  if (!/^[A-Za-z0-9+/]*$/.test(s))
    throw new TypeError('Invalid base64 string')
  const binary = atob(s + '='.repeat((4 - (s.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i)
  return bytes
}
