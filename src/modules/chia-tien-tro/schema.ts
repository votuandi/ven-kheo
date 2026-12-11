// Kiểu dữ liệu của Chia tiền trọ (US-23): người ở, người đứng tên phòng, cách chia từng khoản và các khoản của tháng.
// Lưu trong cài đặt trên máy (src/core/preferences.ts), nên tháng sau mở lại vẫn còn và sao lưu (US-12) mang theo.
import type { SplitMethod } from './calc';

export const MODULE_ID = 'chia-tien-tro';

/** Khóa cài đặt: người ở, người đứng tên và cách chia từng khoản, nhớ cho tháng sau (AC 4). */
export const SETUP_KEY = 'chia-tien-tro.setup';
/** Khóa cài đặt: các khoản của tháng đã lưu gần nhất. */
export const BILLS_KEY = 'chia-tien-tro.bills';

/** Các khoản của tháng, theo thứ tự trên màn. */
export const BILL_IDS = ['room', 'electricity', 'water', 'internet', 'other'] as const;
export type BillId = (typeof BILL_IDS)[number];

/** Khoản thường giữ nguyên mỗi tháng: tháng mới điền sẵn số của tháng đã lưu. */
export const FIXED_BILLS: readonly BillId[] = ['room', 'internet'];

export const SPLIT_METHODS: readonly SplitMethod[] = ['equal', 'byDays', 'custom'];

/** Số ngày ở tối đa của một tháng. */
export const MAX_DAYS = 31;
/** Số phần tối đa một người khi chia theo tỷ lệ tự nhập. */
export const MAX_WEIGHT = 999;

/** Một người ở. `weight`: số phần khi chia theo tỷ lệ tự nhập. */
export type Person = { id: string; name: string; days: number; weight: number };

export type Methods = Readonly<Record<BillId, SplitMethod>>;

export type Setup = {
  people: readonly Person[];
  /** Mã người đứng tên phòng, nhận phần lẻ sau làm tròn. */
  holderId: string | null;
  methods: Methods;
};

export type Amounts = Readonly<Record<BillId, number>>;

/** Các khoản đã lưu của một tháng `2026-12`. Chỉ lưu số đã nhập, không lưu kết quả. */
export type SavedBills = { month: string; amounts: Amounts };
