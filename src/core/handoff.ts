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

/** Giá bán và lãi mỗi đơn trước quảng cáo, ví dụ từ Lãi sàn sang Quảng cáo (US-06). */
export type AdsHandoff = {
  /** Tên sản phẩm của bản ghi, nếu có. */
  name?: string;
  /** Giá bán, số nguyên đồng. */
  price: number;
  /** Lãi mỗi đơn trước quảng cáo, số nguyên đồng; âm là đã lỗ trước quảng cáo. */
  profitBeforeAds: number;
};

export function toAdsParams(handoff: AdsHandoff): Record<string, string> {
  return {
    price: String(handoff.price),
    profitBeforeAds: String(handoff.profitBeforeAds),
    ...(handoff.name ? { name: handoff.name } : {}),
  };
}

/** Đọc lại tham số; thiếu hoặc sai dạng thì trả `null` (mở như từ Trang chủ). */
export function fromAdsParams(params: RouteParams | undefined): AdsHandoff | null {
  if (!params) return null;
  const read = (key: string) => {
    const raw = params[key];
    if (raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  };
  const price = read('price');
  const profitBeforeAds = read('profitBeforeAds');
  if (price === null || price < 0 || profitBeforeAds === null) return null;
  return { ...(params.name ? { name: params.name } : {}), price, profitBeforeAds };
}

/** Giá bán và giá vốn một sản phẩm, ví dụ từ Giá handmade sang Lãi sàn (US-07, AC 9). */
export type PriceHandoff = {
  /** Tên sản phẩm của bản ghi, nếu có. */
  name?: string;
  /** Giá bán, số nguyên đồng. */
  price: number;
  /** Giá vốn, số nguyên đồng. */
  cost: number;
};

export function toPriceParams(handoff: PriceHandoff): Record<string, string> {
  return { price: String(handoff.price), cost: String(handoff.cost), ...(handoff.name ? { name: handoff.name } : {}) };
}

/** Đọc lại tham số; thiếu hoặc sai dạng thì trả `null` (mở như từ Trang chủ). */
export function fromPriceParams(params: RouteParams | undefined): PriceHandoff | null {
  if (!params) return null;
  const read = (key: string) => {
    const raw = params[key];
    if (raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  };
  const price = read('price');
  const cost = read('cost');
  if (price === null || cost === null) return null;
  return { ...(params.name ? { name: params.name } : {}), price, cost };
}

/** Một hạng mục báo giá, ví dụ từ Giá công freelancer sang Báo giá (US-18, AC 4). */
export type QuoteLineHandoff = {
  /** Tên hạng mục, ví dụ tên dự án. */
  name: string;
  /** Đơn vị tính, ví dụ "dự án". */
  unit: string;
  /** Đơn giá, số nguyên đồng. */
  unitPrice: number;
};

export function toQuoteLineParams(handoff: QuoteLineHandoff): Record<string, string> {
  return { lineName: handoff.name, lineUnit: handoff.unit, linePrice: String(handoff.unitPrice) };
}

/** Đọc lại tham số; thiếu tên hoặc giá sai dạng thì trả `null` (mở như từ Trang chủ). */
export function fromQuoteLineParams(params: RouteParams | undefined): QuoteLineHandoff | null {
  const name = params?.lineName?.trim();
  const raw = params?.linePrice;
  if (!name || raw === undefined || raw.trim() === '') return null;
  const unitPrice = Number(raw);
  if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) return null;
  return { name, unit: params?.lineUnit?.trim() ?? '', unitPrice };
}
