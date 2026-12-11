// Hàm tính của Tài xế công nghệ (US-22): các khoản trừ và lãi thật của một ngày chạy, mỗi giờ, mỗi km.
// Hàm thuần, mọi tham số (mức chiết khấu, tiêu hao, giá xăng, khấu hao) qua đối số.
import { roundMoney } from '@/core/money';

/** Doanh thu một app trong ngày và mức chiết khấu app đó lấy. Tỷ lệ dạng thập phân: 0.25 = 25%. */
export type AppRevenue = { revenue: number; commissionRate: number };

/** Thông số xe để tính tiền xăng. */
export type FuelSetup = { litersPer100Km: number; fuelPrice: number };

export type DriverDayInput = {
  apps: readonly AppRevenue[];
  /** Số km đã chạy; `null` là chưa nhập (AC 4): không trừ xăng, khấu hao và không có chỉ số mỗi km. */
  km: number | null;
  /** Số giờ chạy; có thể lẻ (8,5). `null` hoặc 0 thì không có chỉ số mỗi giờ. */
  hours: number | null;
  /** Tiền xăng của ngày, đã tính từ thông số xe (`fuelCostOf`). */
  fuel: number;
  /** Khấu hao và bảo dưỡng mỗi km. */
  depreciationPerKm: number;
  /** Ăn uống, gửi xe và chi phí khác. */
  otherCosts: number;
};

export type DriverDay = {
  revenue: number;
  commission: number;
  fuel: number;
  depreciation: number;
  otherCosts: number;
  /** Lãi thật: doanh thu trừ mọi khoản. Âm là lỗ. */
  profit: number;
  /** Làm tròn xuống 100 đ theo trục số. */
  profitPerHour: number | null;
  /** Làm tròn xuống 100 đ theo trục số. */
  profitPerKm: number | null;
};

/** Chiết khấu app lấy trên doanh thu, làm tròn đến 1 đ. */
export function commissionOf(revenue: number, rate: number): number {
  return roundMoney(revenue * rate);
}

/** Tiền xăng của một quãng đường: km × lít mỗi 100 km × giá xăng, làm tròn đến 100 đ. */
export function fuelCostOf(km: number, { litersPer100Km, fuelPrice }: FuelSetup): number {
  return roundMoney((km * litersPer100Km * fuelPrice) / 100, { step: 100 });
}

/** Khấu hao và bảo dưỡng của một quãng đường, làm tròn đến 1 đ. */
export function depreciationOf(km: number, perKm: number): number {
  return roundMoney(km * perKm);
}

const perUnit = (profit: number, units: number | null) => (units !== null && units > 0 ? roundMoney(profit / units, { step: 100, mode: 'down' }) : null);

/** Lãi thật của một ngày chạy. Tổng các khoản trừ cộng lãi bằng đúng doanh thu. */
export function driverDay(input: DriverDayInput): DriverDay {
  const revenue = input.apps.reduce((sum, app) => sum + app.revenue, 0);
  const commission = input.apps.reduce((sum, app) => sum + commissionOf(app.revenue, app.commissionRate), 0);
  const fuel = input.km !== null ? input.fuel : 0;
  const depreciation = input.km !== null ? depreciationOf(input.km, input.depreciationPerKm) : 0;
  const profit = revenue - commission - fuel - depreciation - input.otherCosts;
  return {
    revenue,
    commission,
    fuel,
    depreciation,
    otherCosts: input.otherCosts,
    profit,
    profitPerHour: perUnit(profit, input.hours),
    profitPerKm: perUnit(profit, input.km),
  };
}

/** Lãi trung bình của các ngày có ghi, làm tròn đến 1 đ. Chưa có ngày nào thì `null`. */
export function averageProfit(profits: readonly number[]): number | null {
  if (profits.length === 0) return null;
  return roundMoney(profits.reduce((sum, value) => sum + value, 0) / profits.length);
}
