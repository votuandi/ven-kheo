// Kiểu dữ liệu của Tài xế công nghệ (US-22): thông số xe, danh sách app gọi xe với mức chiết khấu đã nhớ, và sổ ngày
// chạy. Lưu trong cài đặt trên máy (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.
import type { FuelSetup } from './calc';

export const MODULE_ID = 'tai-xe';

/** Khóa cài đặt: thông số xe. */
export const VEHICLE_KEY = 'tai-xe.vehicle';
/** Khóa cài đặt: các app gọi xe người dùng chạy, mỗi app một mức chiết khấu nhập tay. */
export const APPS_KEY = 'tai-xe.apps';
/** Khóa cài đặt: ngày dạng `2026-12-11` → số liệu ngày chạy đó. */
export const DAYS_KEY = 'tai-xe.days';

/** Thông số xe: lít xăng mỗi 100 km, giá xăng mỗi lít, khấu hao và bảo dưỡng mỗi km. */
export type Vehicle = FuelSetup & { costPerKm: number };

/** Một app gọi xe. App không kết nối với ứng dụng gọi xe: tên và mức chiết khấu do người dùng nhập. */
export type RideApp = { id: string; name: string; commissionRate: number };

/** Doanh thu một app trong ngày, kèm tên và mức chiết khấu lúc lưu để ngày cũ không đổi khi sửa app. */
export type DayApp = { app: string; name: string; revenue: number; commissionRate: number };

/** Một ngày chạy. Chỉ lưu số đã nhập và thông số lúc lưu, không lưu kết quả. */
export type DayEntry = {
  apps: readonly DayApp[];
  /** `null`: chưa nhập số km (AC 4). */
  km: number | null;
  /** `null`: chưa nhập số giờ. */
  hours: number | null;
  otherCosts: number;
  vehicle: Vehicle;
};

export type Days = Readonly<Record<string, DayEntry>>;

/** Số ngày của biểu đồ (AC 3). */
export const CHART_DAYS = 7;
