// Chuyển trạng thái màn Lương gross/net thành phép tính và bản ghi, và ngược lại.
import { formatFeeDate, salaryTaxParamsOf, type FeeTable } from '@/core/fee-table';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcGrossToNet, calcNetToGross, type SalaryBreakdown } from './calc';
import { directions, EMPTY_STATE, insuranceModes, MAX_DEPENDANTS, MODULE_ID, type Direction, type InsuranceMode, type LuongState } from './schema';

/** Mức lương đóng BHXH theo lựa chọn của người dùng; `undefined` nghĩa là đóng đủ trên lương gross. */
export function resolveInsuranceBase(state: LuongState, fees: FeeTable): number | undefined {
  const mode = state.insuranceMode ?? 'full';
  if (mode === 'minimum') return salaryTaxParamsOf(fees).minimumInsuranceBase;
  if (mode === 'custom') {
    const parsed = parseMoney(state.insuranceBase ?? '');
    return parsed !== null && parsed > 0 ? parsed : 0;
  }
  return undefined;
}

/** Kết quả theo bảng phí đang dùng; `null` khi chưa nhập lương. */
export function computeLuong(state: LuongState, fees: FeeTable): SalaryBreakdown | null {
  const amount = parseMoney(state.amount);
  if (amount === null || amount <= 0) return null;
  const params = salaryTaxParamsOf(fees);
  const insuranceBase = resolveInsuranceBase(state, fees);
  const input = { dependants: state.dependants, params, insuranceBase };
  return state.direction === 'grossToNet' ? calcGrossToNet({ ...input, gross: amount }) : calcNetToGross({ ...input, net: amount });
}

/** Lương nhận nếu thêm một người phụ thuộc, cho dòng gợi ý dưới kết quả. `null` khi đang không chịu thuế. */
export function withOneMoreDependant(state: LuongState, result: SalaryBreakdown, fees: FeeTable): SalaryBreakdown | null {
  if (result.tax === 0 || state.dependants >= MAX_DEPENDANTS) return null;
  return calcGrossToNet({
    gross: result.gross,
    dependants: state.dependants + 1,
    params: salaryTaxParamsOf(fees),
    insuranceBase: resolveInsuranceBase(state, fees),
  });
}

/** Ngày hiệu lực của bộ tham số đang dùng, dạng `01/01/2026` (AC 4). */
export function effectiveDateOf(fees: FeeTable): string {
  return formatFeeDate(salaryTaxParamsOf(fees).effectiveFrom);
}

export function toRecordInputs(state: LuongState): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = { direction: state.direction, dependants: state.dependants };
  const amount = parseMoney(state.amount);
  if (amount !== null) inputs.amount = amount;
  const mode = state.insuranceMode ?? 'full';
  if (mode !== 'full') {
    inputs.insuranceMode = mode;
    if (mode === 'custom') {
      const base = parseMoney(state.insuranceBase ?? '');
      if (base !== null) inputs.insuranceBase = base;
    }
  }
  return inputs;
}

function isDirection(value: unknown): value is Direction {
  return directions.some((d) => d === value);
}

function isInsuranceMode(value: unknown): value is InsuranceMode {
  return insuranceModes.some((m) => m === value);
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): LuongState {
  const { direction, amount, dependants, insuranceMode, insuranceBase } = inputs;
  return {
    direction: isDirection(direction) ? direction : EMPTY_STATE.direction,
    amount: typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0 ? formatMoneyInput(String(amount)) : '',
    dependants: typeof dependants === 'number' && Number.isInteger(dependants) ? Math.min(MAX_DEPENDANTS, Math.max(0, dependants)) : 0,
    insuranceMode: isInsuranceMode(insuranceMode) ? insuranceMode : 'full',
    insuranceBase: typeof insuranceBase === 'number' && Number.isSafeInteger(insuranceBase) && insuranceBase >= 0 ? formatMoneyInput(String(insuranceBase)) : '',
  };
}

/** Con số chính: lương nhận khi tính từ gross, lương gross khi tính từ net. */
export function headlineOf(direction: Direction, result: SalaryBreakdown | null): RecordHeadline {
  if (!result) return { value: 0, kind: 'amount' };
  return { value: direction === 'grossToNet' ? result.net : result.gross, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>, fees: FeeTable): RecordHeadline {
  const state = fromRecordInputs(inputs);
  return headlineOf(state.direction, computeLuong(state, fees));
}

export function draftOf(name: string, state: LuongState, fees: FeeTable): RecordDraft {
  const result = computeLuong(state, fees);
  return {
    moduleId: MODULE_ID,
    name,
    detail: t(state.direction === 'grossToNet' ? 'modules.luong-gross-net.detailGross' : 'modules.luong-gross-net.detailNet', {
      amount: formatMoney(parseMoney(state.amount) ?? 0),
      count: String(state.dependants),
    }),
    feeVersion: fees.version,
    inputs: toRecordInputs(state),
    headline: headlineOf(state.direction, result),
  };
}
