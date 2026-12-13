// Hàm tính của Lương gross/net (US-21): bảo hiểm người lao động đóng, thu nhập tính thuế, thuế lũy tiến, lương nhận
// và chi phí phía công ty; tính ngược từ net ra gross. Hàm thuần: mức đóng, mức trần, giảm trừ và biểu thuế đều qua
// đối số (lấy từ tệp cấu hình, có ngày hiệu lực), không viết trong mã.
import { roundMoney } from '@/core/money';

/** Một khoản bảo hiểm bắt buộc. Tỷ lệ dạng thập phân; `cap` là mức lương đóng tối đa, số nguyên đồng. */
export type InsurancePart = { code: string; employeeRate: number; employerRate: number; cap: number };

/** Một bậc thuế: phần thu nhập tính thuế đến `upTo` (đồng) chịu `rate`. Bậc cuối có `upTo: null`. */
export type TaxBracket = { upTo: number | null; rate: number };

export type SalaryParams = {
  insurance: readonly InsurancePart[];
  /** Giảm trừ cho bản thân mỗi tháng. */
  personalDeduction: number;
  /** Giảm trừ cho mỗi người phụ thuộc mỗi tháng. */
  dependantDeduction: number;
  /** Các bậc theo thứ tự tăng dần. */
  brackets: readonly TaxBracket[];
};

export type SalaryBreakdown = {
  gross: number;
  /** Mức lương thực tế dùng để tính bảo hiểm (theo mức đóng đã chọn). */
  insuranceBase: number;
  /** Bảo hiểm người lao động đóng. */
  insurance: number;
  /** Tổng tỷ lệ người lao động đóng, khi chưa chạm trần. */
  insuranceRate: number;
  /** Có khoản bảo hiểm dừng ở mức trần. */
  insuranceCapped: boolean;
  incomeBeforeTax: number;
  personalDeduction: number;
  /** Tổng giảm trừ người phụ thuộc. */
  dependantDeduction: number;
  taxableIncome: number;
  tax: number;
  /** Bậc thuế cao nhất chạm tới, từ 1; 0 khi không có thu nhập tính thuế. */
  bracket: number;
  /** Thuế suất của bậc đó; 0 khi không chịu thuế. */
  bracketRate: number;
  net: number;
  /** Bảo hiểm công ty đóng thêm. */
  employerInsurance: number;
  /** Tổng chi phí công ty trả: gross cộng bảo hiểm công ty đóng. */
  employerCost: number;
};

function assertAmount(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${name} phải là số nguyên không âm, nhận ${value}`);
}

/** Thuế lũy tiến từng phần; làm tròn một lần ở cuối đến 1 đ. */
function progressiveTax(taxable: number, brackets: readonly TaxBracket[]): { tax: number; bracket: number; rate: number } {
  if (taxable <= 0) return { tax: 0, bracket: 0, rate: 0 };
  let exact = 0;
  let lower = 0;
  let bracket = 0;
  let rate = 0;
  for (const [index, step] of brackets.entries()) {
    const upper = step.upTo ?? Infinity;
    const portion = Math.min(taxable, upper) - lower;
    if (portion <= 0) break;
    exact += portion * step.rate;
    bracket = index + 1;
    rate = step.rate;
    lower = upper;
  }
  return { tax: roundMoney(exact), bracket, rate };
}

type GrossInput = { gross: number; dependants: number; params: SalaryParams; insuranceBase?: number };

/** Từ lương gross ra từng dòng khấu trừ và lương nhận. */
export function calcGrossToNet({ gross, dependants, params, insuranceBase }: GrossInput): SalaryBreakdown {
  assertAmount(gross, 'Lương gross');
  assertAmount(dependants, 'Số người phụ thuộc');
  if (insuranceBase !== undefined) assertAmount(insuranceBase, 'Mức đóng bảo hiểm');
  const rawBase = insuranceBase ?? gross;
  let insurance = 0;
  let employerInsurance = 0;
  let insuranceRate = 0;
  let insuranceCapped = false;
  for (const part of params.insurance) {
    const base = Math.min(rawBase, part.cap);
    if (rawBase > part.cap) insuranceCapped = true;
    insurance += roundMoney(base * part.employeeRate);
    employerInsurance += roundMoney(base * part.employerRate);
    insuranceRate += part.employeeRate;
  }
  const incomeBeforeTax = gross - insurance;
  const dependantDeduction = dependants * params.dependantDeduction;
  const taxableIncome = Math.max(0, incomeBeforeTax - params.personalDeduction - dependantDeduction);
  const { tax, bracket, rate } = progressiveTax(taxableIncome, params.brackets);
  return {
    gross,
    insuranceBase: rawBase,
    insurance,
    // Cộng tỷ lệ thập phân có thể lệch ở chữ số cuối (0.08 + 0.015 + 0.01).
    insuranceRate: Math.round(insuranceRate * 1e6) / 1e6,
    insuranceCapped,
    incomeBeforeTax,
    personalDeduction: params.personalDeduction,
    dependantDeduction,
    taxableIncome,
    tax,
    bracket,
    bracketRate: rate,
    net: gross - insurance - tax,
    employerInsurance,
    employerCost: gross + employerInsurance,
  };
}

type NetInput = { net: number; dependants: number; params: SalaryParams; insuranceBase?: number };

/**
 * Từ lương net ra gross: mức gross nhỏ nhất cho lương nhận không thấp hơn `net`. Lương nhận tăng theo gross nên
 * tìm nhị phân trên số nguyên đồng; kết quả tính xuôi lại lệch `net` chỉ vài đồng do làm tròn (AC 2).
 */
export function calcNetToGross({ net, dependants, params, insuranceBase }: NetInput): SalaryBreakdown {
  assertAmount(net, 'Lương net');
  const at = (gross: number) => calcGrossToNet({ gross, dependants, params, insuranceBase });
  let high = Math.max(1, net);
  while (at(high).net < net) {
    if (high > Number.MAX_SAFE_INTEGER / 2) throw new RangeError(`Không tìm được lương gross cho ${net}`);
    high *= 2;
  }
  let low = 0;
  if (at(low).net >= net) return at(low);
  // Bất biến: at(low).net < net ≤ at(high).net.
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (at(mid).net >= net) high = mid;
    else low = mid;
  }
  return at(high);
}
