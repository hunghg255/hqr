import process from 'node:process'
import { formatVietQR, qrToText } from './node'

const HELP = `Usage: bm-qr-to-text <image|base64...> [--json] [--raw]

Read Vietnamese bank QR codes (VietQR) from PNG / JPEG files, base64 strings or data URLs.

  --json   Print the full parsed result as JSON
  --raw    Print only the text inside the QR code
`

async function main() {
  const args = process.argv.slice(2)
  const files = args.filter(a => !a.startsWith('-'))
  if (!files.length || args.includes('-h') || args.includes('--help')) {
    console.log(HELP)
    process.exit(files.length ? 0 : 1)
  }
  const json = args.includes('--json')
  const raw = args.includes('--raw')
  let failed = false
  for (const file of files) {
    try {
      const result = await qrToText(file)
      if (files.length > 1 && !json)
        console.log(`# ${file.length > 60 ? `${file.slice(0, 60)}…` : file}`)
      if (!result) {
        failed = true
        console.error(`No QR code found in ${file.length > 60 ? `${file.slice(0, 60)}…` : file}`)
        continue
      }
      if (json)
        console.log(JSON.stringify({ file, ...result }, null, 2))
      else if (raw)
        console.log(result.text)
      else
        console.log(result.data.isVietQR ? formatVietQR(result.data) : result.text)
    }
    catch (e) {
      failed = true
      console.error(`${file}: ${(e as Error).message}`)
    }
  }
  process.exit(failed ? 1 : 0)
}

main()
