// Nơi duy nhất định dạng, phân tích và làm tròn tiền. Tiền là số nguyên đồng.
// Mọi hàm ở đây là hàm thuần, không đọc ngôn ngữ máy hay cấu hình.

const CURRENCY = 'đ';
const THOUSANDS = '.';
const DECIMAL = ',';

export type RoundMode = 'up' | 'down' | 'nearest';

export type RoundOptions = {
  /** Bội số làm tròn, số nguyên dương đồng: 1, 100, 1000… */
  step?: number;
  /** `up` và `down` theo trục số; `nearest` lấy nửa ra xa số 0. */
  mode?: RoundMode;
};

function assertMoney(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Tiền phải là số nguyên đồng an toàn, nhận ${value}`);
  }
}

function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS);
}

/** `150000` → `150.000`. Dùng cho ô nhập và chỗ đã có chữ "đ" riêng. */
export function formatNumber(value: number): string {
  assertMoney(value);
  if (value === 0) return '0';
  const sign = value < 0 ? '-' : '';
  return sign + groupDigits(String(Math.abs(value)));
}

/** `150000` → `150.000 đ`; `-37000` → `-37.000 đ`. */
export function formatMoney(value: number): string {
  return `${formatNumber(value)} ${CURRENCY}`;
}

/**
 * Số tiền trong ô rất hẹp (lịch tháng): dưới 1 triệu ghi đủ `150.000`, từ 1 triệu rút gọn `1,25tr`, `2,5tỷ`.
 * Số rút gọn làm tròn tới hai chữ số thập phân; màn dùng nó phải cho xem số đủ ở chỗ khác.
 */
export function formatCompactMoney(value: number): string {
  assertMoney(value);
  if (value < 0) throw new RangeError(`Chỉ rút gọn số tiền không âm, nhận ${value}`);
  if (value < 1_000_000) return formatNumber(value);
  const millionHundredths = Math.round(value / 10_000);
  if (millionHundredths < 100_000) return `${formatDecimal(millionHundredths / 100)}tr`;
  return `${formatDecimal(Math.round(value / 10_000_000) / 100)}tỷ`;
}

/** Lãi/lỗ theo design/voice.md: `+37.000 đ`, `−4.000 đ` (dấu trừ U+2212), `0 đ`. */
export function formatSignedMoney(value: number): string {
  assertMoney(value);
  if (value === 0) return formatMoney(0);
  const sign = value > 0 ? '+' : '−';
  return `${sign}${formatMoney(Math.abs(value))}`;
}

/**
 * Đọc số tiền người dùng gõ hoặc dán: `150000`, `150.000`, `150.000 đ`, `1 500 000`, `-37.000`.
 * Bỏ trống trả `null`. Chuỗi không phải số nguyên đồng (chữ, dấu phẩy thập phân,
 * nhóm nghìn sai, vượt số an toàn) cũng trả `null`.
 */
export function parseMoney(text: string): number | null {
  const compact = text.replace(/\s/g, '').replace(/[đ₫]$/i, '');
  if (compact === '') return null;
  if (!/^-?(\d+|\d{1,3}(\.\d{3})+)$/.test(compact)) return null;
  const value = Number(compact.replaceAll(THOUSANDS, ''));
  if (!Number.isSafeInteger(value)) return null;
  return value === 0 ? 0 : value;
}

/** Như `parseMoney`, nhưng ô bỏ trống hoặc không hợp lệ tính là 0. */
export function parseMoneyOrZero(text: string): number {
  return parseMoney(text) ?? 0;
}

/** Số chữ số tối đa của ô nhập, để giá trị luôn là số nguyên an toàn. */
const MAX_INPUT_DIGITS = 15;

/**
 * Định dạng lại chuỗi trong ô nhập khi đang gõ: chỉ giữ chữ số, bỏ số 0 đầu, thêm dấu chấm.
 * `1500` → `1.500`; `''` → `''`. Ô nhập tiền chỉ nhận số không âm.
 */
export function formatMoneyInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, MAX_INPUT_DIGITS);
  if (digits === '') return '';
  return groupDigits(digits.replace(/^0+(?=\d)/, ''));
}

/** Sai số số thực cho phép khi so một thương với số nguyên gần nhất. */
function snapToInteger(quotient: number): number {
  const nearest = Math.round(quotient);
  const tolerance = Math.max(1e-9, Math.abs(quotient) * Number.EPSILON * 16);
  return Math.abs(quotient - nearest) <= tolerance ? nearest : quotient;
}

/**
 * Làm tròn một giá trị (có thể là số thực sau phép nhân phần trăm) về số nguyên đồng,
 * bội số `step`. Gọi một lần ở cuối phép tính. Mặc định gần nhất đến 1 đ.
 */
export function roundMoney(value: number, { step = 1, mode = 'nearest' }: RoundOptions = {}): number {
  if (!Number.isFinite(value)) throw new RangeError(`Không làm tròn được ${value}`);
  if (!Number.isSafeInteger(step) || step <= 0) {
    throw new RangeError(`Bội số làm tròn phải là số nguyên dương, nhận ${step}`);
  }
  const quotient = snapToInteger(value / step);
  let units: number;
  if (mode === 'up') units = Math.ceil(quotient);
  else if (mode === 'down') units = Math.floor(quotient);
  else units = Math.sign(quotient) * Math.round(Math.abs(quotient));
  const result = units * step;
  assertMoney(result);
  return result === 0 ? 0 : result;
}

/** Tỷ lệ thập phân → phần trăm một chữ số thập phân: `0.2467` → `24,7%`, `0.1` → `10%`. */
export function formatPercent(rate: number): string {
  if (!Number.isFinite(rate)) throw new RangeError(`Tỷ lệ không hợp lệ: ${rate}`);
  const tenths = Math.sign(rate) * Math.round(snapToInteger(Math.abs(rate) * 1000));
  if (tenths === 0) return '0%';
  const sign = tenths < 0 ? '-' : '';
  const abs = Math.abs(tenths);
  const whole = groupDigits(String(Math.floor(abs / 10)));
  const fraction = abs % 10;
  return `${sign}${whole}${fraction === 0 ? '' : DECIMAL + fraction}%`;
}

/**
 * Tỷ lệ `part / whole` ra phần trăm, làm tròn một chữ số thập phân (nửa ra xa số 0):
 * `37000 / 150000` → `24.7`. Mẫu bằng 0 trả `null`. Không trả `-0`.
 */
export function percentOneDecimal(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole)) {
    throw new RangeError(`Tỷ lệ không hợp lệ: ${part} / ${whole}`);
  }
  if (whole === 0) return null;
  const sign = Math.sign(part) * Math.sign(whole);
  const tenths = sign * Math.round(snapToInteger((Math.abs(part) * 1000) / Math.abs(whole)));
  return tenths === 0 ? 0 : tenths / 10;
}

/** Số chữ số thập phân tối đa của ô nhập phần trăm (`1,25%`). */
const RATE_DECIMALS = 2;
const RATE_SCALE = 100 * 10 ** RATE_DECIMALS;

export type RateInputOptions = {
  /** Nhận cả đúng 100% (mức giảm giá); mặc định chỉ dưới 100% (mức phí). */
  allowFull?: boolean;
};

/**
 * Đọc mức phần trăm người dùng gõ ra tỷ lệ thập phân: `4` → `0.04`, `4,5` hoặc `4.5` → `0.045`.
 * Tối đa hai chữ số thập phân, không âm, dưới 100%. Bỏ trống hoặc sai dạng trả `null`.
 */
export function parseRateInput(text: string, { allowFull = false }: RateInputOptions = {}): number | null {
  const compact = text.replace(/\s/g, '').replace(/%$/, '').replace(',', '.');
  if (allowFull && /^100(\.0{0,2})?$/.test(compact)) return 1;
  if (!/^\d{1,2}(\.\d{0,2})?$/.test(compact)) return null;
  const [whole = '0', fraction = ''] = compact.split('.');
  const units = Number(whole) * 10 ** RATE_DECIMALS + Number(fraction.padEnd(RATE_DECIMALS, '0'));
  return units / RATE_SCALE;
}

/** Tỷ lệ thập phân ra chuỗi cho ô nhập phần trăm: `0.04` → `4`, `0.045` → `4,5`, `0.0125` → `1,25`. */
export function formatRateInput(rate: number): string {
  if (!Number.isFinite(rate)) throw new RangeError(`Tỷ lệ không hợp lệ: ${rate}`);
  const units = Math.round(snapToInteger(Math.abs(rate) * RATE_SCALE));
  const scale = 10 ** RATE_DECIMALS;
  const whole = Math.floor(units / scale);
  const fraction = String(units % scale).padStart(RATE_DECIMALS, '0').replace(/0+$/, '');
  return `${rate < 0 && units > 0 ? '-' : ''}${whole}${fraction ? DECIMAL + fraction : ''}`;
}

/** Ô nhập phần trăm khi đang gõ: chỉ giữ chữ số và một dấu phẩy thập phân. */
export function formatRateTyping(text: string, { allowFull = false }: RateInputOptions = {}): string {
  const cleaned = text.replace('.', ',').replace(/[^\d,]/g, '');
  const [whole = '', ...rest] = cleaned.split(',');
  const head = whole.slice(0, allowFull ? 3 : 2);
  return rest.length > 0 ? `${head},${rest.join('').slice(0, RATE_DECIMALS)}` : head;
}

/** Số thập phân không phải tiền, tối đa hai chữ số sau dấu phẩy: `2.35` → `2,35`, `1.1` → `1,1`, `2` → `2`. */
export function formatDecimal(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`Số không hợp lệ: ${value}`);
  const hundredths = Math.round(snapToInteger(Math.abs(value) * 100));
  const whole = groupDigits(String(Math.floor(hundredths / 100)));
  const fraction = String(hundredths % 100).padStart(2, '0').replace(/0+$/, '');
  return `${value < 0 && hundredths > 0 ? '-' : ''}${whole}${fraction ? DECIMAL + fraction : ''}`;
}

/** Tỷ số luôn hiện đủ hai chữ số thập phân, dấu phẩy (ROAS, US-06 AC 8): `3.06` → `3,06`, `4` → `4,00`. */
export function formatRatio(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`Số không hợp lệ: ${value}`);
  const hundredths = Math.round(snapToInteger(Math.abs(value) * 100));
  const whole = groupDigits(String(Math.floor(hundredths / 100)));
  const fraction = String(hundredths % 100).padStart(2, '0');
  return `${value < 0 && hundredths > 0 ? '-' : ''}${whole}${DECIMAL}${fraction}`;
}

/** Số chữ số phần nguyên và phần thập phân tối đa của ô nhập số thập phân không phải tiền. */
export type DecimalInputLimits = { readonly whole: number; readonly fraction: number };

const DECIMAL_INPUT: DecimalInputLimits = { whole: 3, fraction: 2 };

/** Ô nhập lượng (gói 1.000 g, dùng 0,125 kg, 20 phút): nhiều chữ số hơn ô tỷ số. */
export const QUANTITY_INPUT: DecimalInputLimits = { whole: 6, fraction: 3 };

/** Ô nhập số thập phân không phải tiền (ROAS `4,0`) khi đang gõ: chữ số và một dấu phẩy. */
export function formatDecimalTyping(text: string, limits: DecimalInputLimits = DECIMAL_INPUT): string {
  const cleaned = text.replace('.', ',').replace(/[^\d,]/g, '');
  const [whole = '', ...rest] = cleaned.split(',');
  const head = whole.slice(0, limits.whole);
  return rest.length > 0 ? `${head},${rest.join('').slice(0, limits.fraction)}` : head;
}

/** Đọc ô nhập số thập phân: `4,0` hoặc `4.0` → `4`. Bỏ trống hoặc sai dạng trả `null`. */
export function parseDecimalInput(text: string, limits: DecimalInputLimits = DECIMAL_INPUT): number | null {
  const compact = text.replace(/\s/g, '').replace(',', '.');
  const pattern = new RegExp(`^\\d{1,${limits.whole}}(\\.\\d{0,${limits.fraction}})?$`);
  if (!pattern.test(compact)) return null;
  return Number(compact);
}

/** Lượng ra chuỗi để hiện hoặc điền lại ô nhập, tối đa ba chữ số thập phân: `0.125` → `0,125`, `1000` → `1000`. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`Số không hợp lệ: ${value}`);
  const thousandths = Math.round(snapToInteger(Math.abs(value) * 1000));
  const whole = String(Math.floor(thousandths / 1000));
  const fraction = String(thousandths % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${value < 0 && thousandths > 0 ? '-' : ''}${whole}${fraction ? DECIMAL + fraction : ''}`;
}
