// Dữ liệu chuyển giữa các module qua tham số điều hướng (quy tắc: module không import lẫn nhau).
// Module gửi dựng tham số bằng `toCostsParams`; module nhận đọc lại bằng `fromCostsParams`.

/** Giá và chi phí mỗi đơn của một sản phẩm bán trên sàn, ví dụ từ Lãi sàn sang Khuyến mãi (US-05). */
export type CostsHandoff = {
  /** Tên sản phẩm của bản ghi, nếu có. */
  name?: string;
  /** Tên sàn để hiện, ví dụ "TikTok Shop". */
  platform?: string;
  /** Giá bán (giá gốc), số nguyên đồng. */
  price: number;
  cost: number;
  /** Tổng phí sàn tính theo phần trăm doanh thu, tỷ lệ thập phân. */
  percentFees: number;
  /** Chi phí cố định khác của sàn mỗi đơn (phí cố định, voucher shop chịu), số nguyên đồng. */
  fixedFee: number;
  adsPerOrder: number;
  packaging: number;
};

/** Tham số điều hướng dạng chuỗi, như Expo Router nhận. */
export type RouteParams = Readonly<Record<string, string>>;

const MONEY_KEYS = ['price', 'cost', 'fixedFee', 'adsPerOrder', 'packaging'] as const;

export function toCostsParams(handoff: CostsHandoff): Record<string, string> {
  const params: Record<string, string> = { percentFees: String(handoff.percentFees) };
  for (const key of MONEY_KEYS) params[key] = String(handoff[key]);
  if (handoff.name) params.name = handoff.name;
  if (handoff.platform) params.platform = handoff.platform;
  return params;
}

/** Đọc lại tham số; thiếu hoặc sai dạng một số bắt buộc thì trả `null` (mở như từ Trang chủ). */
export function fromCostsParams(params: RouteParams | undefined): CostsHandoff | null {
  if (!params) return null;
  const read = (key: string, check: (n: number) => boolean) => {
    const raw = params[key];
    if (raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return check(value) ? value : null;
  };
  const isMoney = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const percentFees = read('percentFees', (n) => Number.isFinite(n) && n >= 0 && n < 1);
  if (percentFees === null) return null;
  const money: Partial<Record<(typeof MONEY_KEYS)[number], number>> = {};
  for (const key of MONEY_KEYS) {
    const value = read(key, isMoney);
    if (value === null) return null;
    money[key] = value;
  }
  const { price = 0, cost = 0, fixedFee = 0, adsPerOrder = 0, packaging = 0 } = money;
  return {
    ...(params.name ? { name: params.name } : {}),
    ...(params.platform ? { platform: params.platform } : {}),
    price,
    cost,
    percentFees,
    fixedFee,
    adsPerOrder,
    packaging,
  };
}
