# bm-qr-to-text

Đọc ảnh QR ngân hàng Việt Nam (VietQR / NAPAS 247, chuẩn EMVCo) ra **text** và ra **thông tin chuyển khoản**: ngân hàng, số tài khoản, chủ tài khoản, số tiền, nội dung.

Đây là chiều ngược lại của [`hqr`](https://github.com/hunghg255/hqr): `hqr` tạo QR từ text, còn `bm-qr-to-text` đọc QR từ ảnh.

- Chạy được trên **Node.js** (đường dẫn file, PNG/JPEG Buffer) và **trình duyệt** (File, Blob, URL, `<img>`, `<canvas>`, `<video>`, ImageData)
- Đọc được QR màu đảo (QR sáng trên nền tối) và ảnh chụp lớn (tự thu nhỏ rồi đọc lại)
- Kiểm tra CRC (tag 63) để biết QR có bị sửa không
- Tra tên ngân hàng từ mã BIN NAPAS, có thể truyền danh sách riêng
- Nhận ảnh dạng **base64** (có hoặc không có tiền tố `data:image/...;base64,`)
- Kèm CLI

## Cài đặt

```bash
npm install bm-qr-to-text
```

## CLI

```bash
npx bm-qr-to-text qr.png
```

```
Ngân hàng: BIDV - Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (970418)
Số tài khoản: 21510001234567
Chủ tài khoản: TRAN THI B
Số tiền: 125.000 VND
Nội dung: Chuyen tien an trua
Loại QR: Động (dùng 1 lần)
CRC: B042 (hợp lệ)
```

`--raw` chỉ in text trong QR, `--json` in toàn bộ kết quả dạng JSON.

## Node.js

```ts
import { formatVietQR, qrToText } from 'bm-qr-to-text/node'

const result = await qrToText('./qr.png') // hoặc base64, Buffer PNG/JPEG, hoặc { data, width, height }

if (!result) {
  console.log('Không tìm thấy QR')
}
else {
  result.text // chuỗi gốc trong QR: "000201010212385800..."
  result.data.isVietQR // true nếu là QR chuyển khoản NAPAS
  result.data.bank // { bin: '970418', code: 'BIDV', shortName: 'BIDV', name: '...' }
  result.data.accountNumber // '21510001234567'
  result.data.amount // '125000'
  result.data.description // 'Chuyen tien an trua'
  console.log(formatVietQR(result.data))
}
```

Node hỗ trợ sẵn PNG và JPEG. Với WebP, HEIC… hãy tự giải mã ra RGBA rồi truyền vào, ví dụ với `sharp`:

```ts
import sharp from 'sharp'

const { data, info } = await sharp('qr.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const result = await qrToText({ data, width: info.width, height: info.height })
```

## Ảnh dạng base64

Truyền thẳng chuỗi base64 vào `qrToText`, chạy được cả Node lẫn trình duyệt:

```ts
await qrToText('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...') // data URL
await qrToText('iVBORw0KGgoAAAANSUhEUg...') // base64 thuần (PNG, JPEG...)
```

- Chấp nhận cả base64 bị xuống dòng và base64url (`-`, `_`).
- Base64 thuần được nhận diện qua phần đầu của ảnh (PNG `iVBORw0KGgo`, JPEG `/9j/`...), nên không bị nhầm với đường dẫn file.
- CLI cũng nhận base64: `npx bm-qr-to-text "data:image/png;base64,..."`.
- Cần tự xử lý thì dùng `base64ToBytes(str)` và `isBase64Image(str)`.

## Trình duyệt

```ts
import { qrToText } from 'bm-qr-to-text'

input.addEventListener('change', async () => {
  const result = await qrToText(input.files[0]) // File, Blob, URL, base64, <img>, <canvas>, <video>, ImageData
  console.log(result?.data)
})
```

## Chỉ phân tích text

Nếu bạn đã có text (ví dụ từ camera scanner khác), dùng `parseVietQR`:

```ts
import { parseVietQR } from 'bm-qr-to-text'

const data = parseVietQR('00020101021238580010A000000727...6304B042')
```

## API

| Hàm | Mô tả |
| --- | --- |
| `qrToText(input, options?)` | Đọc QR từ ảnh, trả về `{ text, data, location }` hoặc `null`. Bản browser ở `bm-qr-to-text`, bản Node ở `bm-qr-to-text/node` |
| `decodeImageData(imageData, options?)` | Đọc QR từ pixel RGBA, chạy được ở mọi môi trường, không async |
| `decodeImageBuffer(bytes)` | (Node) Giải mã PNG/JPEG ra RGBA |
| `toImageData(input)` | (Browser) Lấy pixel từ File/Blob/URL/`<img>`/`<canvas>`… |
| `base64ToBytes(str)` / `isBase64Image(str)` | Giải mã / nhận diện ảnh base64 hoặc data URL |
| `parseVietQR(text, { banks? })` | Phân tích chuỗi EMVCo/VietQR |
| `formatVietQR(data)` | Chuyển kết quả thành các dòng text tiếng Việt dễ đọc |
| `parseTLV(text)` | Tách chuỗi EMVCo thành các trường ID-độ dài-giá trị |
| `verifyCRC(text)` / `crc16(text)` | Kiểm tra / tính CRC-16/CCITT-FALSE |
| `BANKS` / `findBankByBin(bin)` | Danh sách ngân hàng theo BIN NAPAS |

Options của `qrToText` / `decodeImageData`:

- `tryInvert` (mặc định `true`): thử cả QR màu đảo
- `tryDownscale` (mặc định `true`): ảnh lớn thì thử thêm bản thu nhỏ 2x, 3x, 4x
- `banks`: danh sách ngân hàng dùng để tra BIN

### Các trường của `VietQRData`

| Trường | Tag EMVCo | Ý nghĩa |
| --- | --- | --- |
| `initiationMethod` | 01 | `static` (11, dùng nhiều lần) / `dynamic` (12, có số tiền) |
| `guid` | 38.00 | `A000000727` (NAPAS) |
| `bankBin`, `bank` | 38.01.00 | Mã BIN ngân hàng và thông tin ngân hàng |
| `accountNumber` | 38.01.01 | Số tài khoản hoặc số thẻ |
| `serviceCode`, `service` | 38.02 | `QRIBFTTA` → `account`, `QRIBFTTC` → `card` |
| `currency` | 53 | `704` = VND |
| `amount` | 54 | Số tiền |
| `country` | 58 | `VN` |
| `merchantName` | 59 | Tên chủ tài khoản / đơn vị |
| `merchantCity` | 60 | Thành phố |
| `description` | 62.08 | Nội dung chuyển khoản |
| `additionalData` | 62 | Các trường bổ sung khác (số hoá đơn, mã cửa hàng…) |
| `crc`, `crcValid` | 63 | CRC và kết quả kiểm tra |
| `fields` | | Toàn bộ các trường đã tách, để tự đọc các tag khác |

## Credits

Nhận diện QR từ ảnh dùng [jsQR](https://github.com/cozmo/jsQR). Giải mã PNG/JPEG trên Node dùng [pngjs](https://github.com/pngjs/pngjs) và [jpeg-js](https://github.com/jpeg-js/jpeg-js).

## License

[MIT](./LICENSE)
