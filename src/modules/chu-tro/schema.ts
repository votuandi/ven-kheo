// Kiểu dữ liệu của Chủ trọ (US-17): thiết lập dãy trọ và sổ chỉ số từng tháng. Lưu trong cài đặt trên máy
// (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.

export const MODULE_ID = 'chu-tro';

/** Khóa cài đặt: phòng, giá thuê, đơn giá điện nước, khoản cố định, lịch nhắc. */
export const SETUP_KEY = 'chu-tro.setup';
/** Khóa cài đặt: chỉ số và trạng thái từng phòng theo tháng. */
export const MONTHS_KEY = 'chu-tro.months';
/** Mã thông báo nhắc chốt số; đặt lại cùng mã thì thay lịch cũ. */
export const REMINDER_ID = 'chu-tro.reminder';

export const waterModes = ['person', 'cubic'] as const;
/** `person`: nước khoán theo số người. `cubic`: theo đồng hồ nước, tính theo khối. */
export type WaterMode = (typeof waterModes)[number];

export const meters = ['electric', 'water'] as const;
export type Meter = (typeof meters)[number];

export type FixedFee = { id: string; name: string; amount: number };

export type Room = {
  id: string;
  /** Tên hay số phòng, ví dụ "101". */
  name: string;
  /** Tên người thuê, in trên phiếu; có thể để trống. */
  tenant: string;
  rent: number;
  /** Số người ở, dùng khi nước tính theo người. */
  people: number;
  /** Chỉ số lúc bắt đầu dùng app: chỉ số cũ của tháng đầu tiên. */
  start: Record<Meter, number>;
};

export type Reminder = { day: number; hour: number };

export type Setup = {
  electricRate: number;
  waterMode: WaterMode;
  /** Đơn giá nước: mỗi người hoặc mỗi khối, theo `waterMode`. */
  waterRate: number;
  fixedFees: readonly FixedFee[];
  rooms: readonly Room[];
  /** Lịch nhắc chốt số hàng tháng; `null` là tắt. */
  reminder: Reminder | null;
};

/**
 * Giá và chỉ số cũ dùng để tính phiếu của một phòng trong một tháng. Chốt lại khi gửi phiếu hay đánh dấu đã thu:
 * sửa thiết lập sau đó không đổi phiếu đã gửi, đã thu (AC 5).
 */
export type Pricing = {
  rent: number;
  people: number;
  electricRate: number;
  waterMode: WaterMode;
  waterRate: number;
  fixedFees: readonly FixedFee[];
  old: Record<Meter, number>;
};

/** Một phòng trong một tháng. Mọi số là chỉ số công tơ, không phải tiền. */
export type RoomMonth = {
  /** Chỉ số mới đã nhập; `null` là chưa nhập. */
  reading: Record<Meter, number | null>;
  /**
   * Chỉ số đầu của công tơ mới khi đã thay công tơ trong tháng (AC 2); thay cho chỉ số cũ của tháng này.
   * `null` là không thay.
   */
  restart: Record<Meter, number | null>;
  /** Phòng trống tháng này: không lập phiếu, chỉ số cũ chuyển nguyên sang tháng sau (AC 4). */
  skipped: boolean;
  sentAt: number | null;
  paidAt: number | null;
  /** Giá đã chốt khi gửi phiếu hoặc thu tiền; `null` là chưa chốt, tính theo thiết lập hiện tại. */
  pricing: Pricing | null;
};

/** Tháng dạng `2026-11` → phòng → số liệu. */
export type Months = Readonly<Record<string, Readonly<Record<string, RoomMonth>>>>;

export type RoomStatus = 'skipped' | 'pending' | 'error' | 'entered' | 'sent' | 'paid';

/** Nhắc vào ngày 1–28 để tháng nào cũng có ngày đó. Giờ nhắc mặc định. */
export const REMINDER_MAX_DAY = 28;
export const REMINDER_HOUR = 8;
