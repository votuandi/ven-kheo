// Mã VietQR chuyển khoản (US-15): chuỗi theo chuẩn EMVCo QR của NAPAS, dựng ngay trên máy, không cần mạng.
// Hàm thuần: số tiền, tài khoản và nội dung đều đi qua đối số.

export type VietQrInput = {
  /** Mã BIN 6 chữ số của ngân hàng nhận. */
  bin: string;
  accountNumber: string;
  /** Số tiền, số nguyên đồng dương. */
  amount: number;
  /** Nội dung chuyển khoản; nên đi qua `transferContent` trước. */
  content: string;
};

/** Mã định danh dịch vụ chuyển nhanh NAPAS 247 trong trường 38. */
const NAPAS_GUID = 'A000000727';
/** Dịch vụ chuyển tới tài khoản (không phải tới thẻ). */
const SERVICE_ACCOUNT = 'QRIBFTTA';
/** Mã tiền tệ VND theo ISO 4217. */
const CURRENCY_VND = '704';
/** Nhiều app ngân hàng cắt nội dung dài hơn 25 ký tự. */
export const TRANSFER_CONTENT_MAX = 25;

/** Số tài khoản: chữ và số, 6 đến 19 ký tự. */
export const ACCOUNT_NUMBER_PATTERN = /^[0-9A-Za-z]{6,19}$/;

function field(id: string, value: string): string {
  if (value.length > 99) throw new Error(`Trường ${id} dài quá 99 ký tự`);
  return id + String(value.length).padStart(2, '0') + value;
}

/** CRC-16/CCITT-FALSE (đa thức 0x1021, khởi đầu 0xFFFF), 4 chữ số hex in hoa. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i += 1) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Nội dung chuyển khoản an toàn cho mọi app ngân hàng: bỏ dấu, `đ` thành `d`, chỉ giữ chữ, số và một khoảng trắng,
 * tối đa 25 ký tự.
 */
export function transferContent(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^0-9A-Za-z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TRANSFER_CONTENT_MAX)
    .trim();
}

/** Chuỗi VietQR động (có số tiền) chuyển tới một tài khoản. */
export function vietQrPayload({ bin, accountNumber, amount, content }: VietQrInput): string {
  if (!/^\d{6}$/.test(bin)) throw new Error('Mã BIN ngân hàng phải có 6 chữ số');
  if (!ACCOUNT_NUMBER_PATTERN.test(accountNumber)) throw new Error('Số tài khoản sai dạng');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Số tiền phải là số nguyên đồng dương');
  const beneficiary = field('00', bin) + field('01', accountNumber);
  const merchant = field('00', NAPAS_GUID) + field('01', beneficiary) + field('02', SERVICE_ACCOUNT);
  const body =
    field('00', '01') +
    // 12: mã dùng một lần, có số tiền.
    field('01', '12') +
    field('38', merchant) +
    field('53', CURRENCY_VND) +
    field('54', String(amount)) +
    field('58', 'VN') +
    (content ? field('62', field('08', content)) : '') +
    '6304';
  return body + crc16(body);
}

/** Đọc một tầng trường EMVCo (mã 2 ký tự, độ dài 2 chữ số, giá trị). Dùng để kiểm lại chuỗi đã dựng. */
export function parseEmv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let at = 0;
  while (at + 4 <= payload.length) {
    const id = payload.slice(at, at + 2);
    const length = Number(payload.slice(at + 2, at + 4));
    if (!Number.isInteger(length) || at + 4 + length > payload.length) throw new Error(`Trường ${id} sai độ dài`);
    fields.set(id, payload.slice(at + 4, at + 4 + length));
    at += 4 + length;
  }
  if (at !== payload.length) throw new Error('Chuỗi EMVCo thừa ký tự');
  return fields;
}
