// Kiểu dữ liệu của Báo giá (US-16): bảng giá của tôi, danh bạ khách, báo giá.
import type { BaoGiaDiscount } from './calc';

export const MODULE_ID = 'bao-gia';

/** Khóa cài đặt: bảng giá dịch vụ của người dùng. */
export const PRICE_LIST_KEY = 'bao-gia.priceList';
/** Khóa cài đặt: nhóm hạng mục của bảng giá. */
export const PRICE_CATEGORIES_KEY = 'bao-gia.priceCategories';
/** Khóa cài đặt: danh bạ khách. */
export const CUSTOMERS_KEY = 'bao-gia.customers';
/** Khóa cài đặt: số báo giá lớn nhất đã cấp. Chỉ tăng, không giảm khi xóa báo giá (AC 3). */
export const COUNTER_KEY = 'bao-gia.lastNumber';

export const quoteStatuses = ['draft', 'sent', 'accepted', 'paid'] as const;
export type QuoteStatus = (typeof quoteStatuses)[number];

/** Một nhóm hạng mục trong bảng giá của tôi (ví dụ: Điện lạnh, Sơn sửa nhà, Điện nước). */
export type PriceCategory = { id: string; name: string };

/** Một hạng mục trong bảng giá của tôi. */
export type PriceItem = { id: string; name: string; unit: string; unitPrice: number; categoryId?: string | null };

export type Customer = { id: string; name: string; phone: string; address: string };

/**
 * Một dòng của báo giá. Giữ bản sao tên, đơn vị, đơn giá lúc thêm: sửa ở đây không đổi bảng giá gốc (AC 2).
 * `priceItemId` trỏ về hạng mục gốc để cập nhật khi người dùng chọn.
 */
export type QuoteLine = { priceItemId: string | null; name: string; unit: string; quantity: number; unitPrice: number };

export type Quote = {
  /** Số thứ tự, cấp một lần khi tạo, không trùng (AC 3). */
  number: number;
  /** Ngày lập, mili giây. */
  issuedAt: number;
  /** Hạn hiệu lực, số ngày kể từ ngày lập. */
  validDays: number;
  /** Bản sao thông tin khách lúc chọn. */
  customer: Customer | null;
  lines: readonly QuoteLine[];
  discount: BaoGiaDiscount;
  note: string;
  status: QuoteStatus;
  /** Ngày thu tiền; có khi trạng thái là đã thu (AC 4). */
  paidAt: number | null;
};

/** Hạn hiệu lực mặc định của báo giá mới (mockup: 7 ngày). Người dùng sửa được. */
export const DEFAULT_VALID_DAYS = 7;
