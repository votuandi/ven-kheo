// Hàm tính thuần của Giá công freelancer (US-18). Không đọc cấu hình, giờ máy hay kho lưu; mọi số đi vào qua tham số.
import { roundMoney } from '@/core/money';

/** Tiền là số nguyên đồng. Tỷ lệ dạng thập phân (0.2 = 20%). */
export type GiaCongInput = {
  /** Thu nhập mong muốn mỗi tháng. */
  targetIncome: number;
  /** Chi phí cố định mỗi tháng: phần mềm, thiết bị, chỗ làm. */
  fixedCosts: number;
  /** Số ngày làm trong tháng. */
  workDays: number;
  /** Số giờ tính tiền được mỗi ngày, có thể có phần lẻ (4,5 giờ). */
  billableHoursPerDay: number;
  /** Số giờ dự kiến của một dự án. Bỏ trống thì chưa ước tính dự án. */
  projectHours?: number;
  /** Phần trăm dự phòng phát sinh cộng vào giá dự án. */
  contingency?: number;
};

export type GiaCongResult = {
  /** Số giờ tính tiền trong tháng: số ngày × giờ mỗi ngày. */
  billableHours: number;
  /** Giờ tính tiền bằng 0: không chia được, cần nhập lại (AC 2). */
  hoursInvalid: boolean;
  /** (Thu nhập + chi phí) ÷ giờ tính tiền, làm tròn đến 1 đ. `null` khi giờ tính tiền bằng 0. */
  hourlyRate: number | null;
  /** Số giờ dự án × giá giờ, chưa dự phòng. */
  projectBase: number | null;
  /** Giá dự án có dự phòng, trước khi làm tròn đến 10.000 đ (AC 3). */
  projectExact: number | null;
  /** Giá dự án có dự phòng, làm tròn đến 10.000 đ gần nhất (AC 3). */
  projectPrice: number | null;
};

/** Bước làm tròn giá dự án (AC 3). */
export const PROJECT_PRICE_STEP = 10_000;

export function calcGiaCong(input: GiaCongInput): GiaCongResult {
  const { targetIncome, fixedCosts, workDays, billableHoursPerDay, projectHours, contingency = 0 } = input;
  const billableHours = Math.max(0, workDays) * Math.max(0, billableHoursPerDay);
  const empty: GiaCongResult = { billableHours, hoursInvalid: !(billableHours > 0), hourlyRate: null, projectBase: null, projectExact: null, projectPrice: null };
  if (empty.hoursInvalid) return { ...empty, billableHours: 0 };

  const hourlyRate = roundMoney((targetIncome + fixedCosts) / billableHours);
  const result: GiaCongResult = { ...empty, hourlyRate };
  if (projectHours === undefined || !(projectHours > 0)) return result;

  const projectBase = roundMoney(projectHours * hourlyRate);
  const projectExact = projectBase + roundMoney(projectBase * Math.max(0, contingency));
  return { ...result, projectBase, projectExact, projectPrice: roundMoney(projectExact, { step: PROJECT_PRICE_STEP }) };
}
