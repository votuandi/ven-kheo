// Quản lý danh sách sàn tùy chỉnh cho Lãi sàn: mặc định khởi tạo từ 3 sàn trong bảng phí (Shopee, TikTok Shop, Lazada),
// cho phép thêm, sửa, xóa sàn hoặc khôi phục mặc định; lưu trong cài đặt trên máy.
import type { FeeTable, PlatformFees } from '@/core/fee-table';
import type { PreferenceValue } from '@/core/preferences';

type PlatformFeeSpec = PlatformFees['fees'][number];

export const PLATFORMS_KEY = 'lai-san.platforms';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseFee(value: unknown): PlatformFeeSpec | null {
  if (!isObject(value) || typeof value.code !== 'string' || typeof value.name !== 'string' || typeof value.effectiveFrom !== 'string') {
    return null;
  }
  if (value.type === 'percent') {
    if (typeof value.rate !== 'number' || !Number.isFinite(value.rate) || value.rate < 0 || value.rate >= 1) return null;
    const base = value.base === 'afterVoucher' ? 'afterVoucher' : 'price';
    return { code: value.code, name: value.name, type: 'percent', rate: value.rate, base, effectiveFrom: value.effectiveFrom };
  }
  if (value.type === 'fixed') {
    if (typeof value.amount !== 'number' || !Number.isSafeInteger(value.amount) || value.amount < 0) return null;
    return { code: value.code, name: value.name, type: 'fixed', amount: value.amount, effectiveFrom: value.effectiveFrom };
  }
  return null;
}

function parsePlatform(value: unknown): PlatformFees | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null;
  if (value.id.trim() === '' || value.name.trim() === '' || !Array.isArray(value.fees)) return null;
  const fees = value.fees.map(parseFee).filter((f): f is PlatformFeeSpec => f !== null);
  if (fees.length === 0) return null;
  return { id: value.id, name: value.name.trim(), fees };
}

/** Đọc danh sách sàn đã tùy chỉnh; chưa tùy chỉnh hoặc dữ liệu hỏng thì dùng 3 sàn mặc định trong bảng phí. */
export function resolvePlatforms(
  raw: PreferenceValue | undefined,
  defaults: FeeTable['platforms'],
): FeeTable['platforms'] {
  if (!Array.isArray(raw)) return defaults;
  const parsed = raw.map(parsePlatform).filter((p): p is PlatformFees => p !== null);
  const [first, ...rest] = parsed;
  return first ? [first, ...rest] : defaults;
}

/** Tạo hoặc cập nhật thông số sàn từ form quản lý sàn. */
export function buildPlatformSpec({
  id,
  name,
  commissionRate,
  paymentRate,
  handlingAmount,
  updatedAt,
}: {
  id: string;
  name: string;
  commissionRate: number;
  paymentRate: number;
  handlingAmount: number;
  updatedAt: string;
}): PlatformFees {
  return {
    id,
    name: name.trim(),
    fees: [
      { code: 'commission', name: 'Hoa hồng nền tảng', type: 'percent', rate: commissionRate, base: 'price', effectiveFrom: updatedAt },
      { code: 'payment', name: 'Phí thanh toán', type: 'percent', rate: paymentRate, base: 'afterVoucher', effectiveFrom: updatedAt },
      { code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: handlingAmount, effectiveFrom: updatedAt },
    ],
  };
}

/** Đọc nhanh 3 thông số cơ bản (hoa hồng, thanh toán, xử lý cố định) của một sàn để điền sẵn khi sửa. */
export function extractBasicFees(platform: PlatformFees): { commissionRate: number; paymentRate: number; handlingAmount: number } {
  const commission = platform.fees.find((f) => f.type === 'percent' && f.code === 'commission') ?? platform.fees.find((f) => f.type === 'percent');
  const payment = platform.fees.find((f) => f.type === 'percent' && f !== commission);
  const handling = platform.fees.find((f) => f.type === 'fixed');
  return {
    commissionRate: commission?.type === 'percent' ? commission.rate : 0,
    paymentRate: payment?.type === 'percent' ? payment.rate : 0,
    handlingAmount: handling?.type === 'fixed' ? handling.amount : 0,
  };
}

export function upsertPlatform(list: readonly PlatformFees[], next: PlatformFees): PlatformFees[] {
  const index = list.findIndex((item) => item.id === next.id);
  if (index < 0) return [...list, next];
  return list.map((item, i) => (i === index ? next : item));
}

export function deletePlatform(list: readonly PlatformFees[], id: string): PlatformFees[] | null {
  const next = list.filter((item) => item.id !== id);
  return next.length > 0 ? next : null;
}
