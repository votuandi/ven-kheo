// Chuyển ô nhập của Lãi vay thật thành phép tính và bản ghi, và ngược lại.
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcLoan, loanKinds, type LoanInput, type LoanKind, type LoanOutcome } from './calc';
import { EMPTY_LOAN, EMPTY_STATE, MODULE_ID, periodUnits, type LaiVayState, type LoanForm, type LoanSlot, type PeriodUnit } from './schema';

/** Ô còn trống: chưa tính, chỉ nhắc cần nhập gì. */
export type LoanView = { status: 'empty' } | LoanOutcome;

/** Số kỳ hạn gõ vào; đổi sang số tháng nguyên nếu chọn đơn vị năm. */
function parseTermMonths(text: string, unit: PeriodUnit): number | null {
  const raw = parseDecimalInput(text, QUANTITY_INPUT);
  if (raw === null) return null;
  return unit === 'year' ? Math.round(raw * 12 * 1e6) / 1e6 : raw;
}

/** Quy đổi lãi suất sang tỷ lệ tháng. */
function parseMonthlyRate(text: string, unit: PeriodUnit): number | null {
  const raw = parseRateInput(text);
  if (raw === null) return null;
  return unit === 'year' ? raw / 12 : raw;
}

/** Đọc ô nhập ra đầu vào của hàm tính; `null` khi còn ô bắt buộc để trống. Phí để trống là 0 đ. */
export function toLoanInput(form: LoanForm): LoanInput | null {
  const principal = parseMoney(form.principal);
  const months = parseTermMonths(form.months, form.termUnit);
  const fees = form.fees.trim() === '' ? 0 : parseMoney(form.fees);
  if (principal === null || months === null || fees === null) return null;
  if (form.kind === 'payment') {
    const payment = parseMoney(form.payment);
    return payment === null ? null : { kind: 'payment', principal, months, payment, fees };
  }
  const monthlyRate = parseMonthlyRate(form.rate, form.rateUnit);
  if (monthlyRate === null) return null;

  const hasFloating = form.floatingTerm.trim() !== '' || form.floatingRate.trim() !== '';
  if (!hasFloating) {
    return { kind: form.kind, principal, months, monthlyRate, fees };
  }
  const floatingMonths = parseTermMonths(form.floatingTerm, form.floatingTermUnit);
  const floatingMonthlyRate = parseMonthlyRate(form.floatingRate, form.rateUnit);
  if (floatingMonths === null || floatingMonthlyRate === null) {
    return { kind: form.kind, principal, months, monthlyRate, fees };
  }
  return { kind: form.kind, principal, months, monthlyRate, fees, floatingMonths, floatingMonthlyRate };
}

export function computeLoan(form: LoanForm): LoanView {
  const input = toLoanInput(form);
  return input ? calcLoan(input) : { status: 'empty' };
}

function formInputs(form: LoanForm, prefix: string): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = { [`${prefix}kind`]: form.kind };
  const put = (key: string, value: number | null) => {
    if (value !== null) inputs[`${prefix}${key}`] = value;
  };
  put('principal', parseMoney(form.principal));
  put('months', parseTermMonths(form.months, form.termUnit));
  if (form.termUnit !== 'month') inputs[`${prefix}termUnit`] = form.termUnit;
  put('fees', parseMoney(form.fees));
  if (form.kind === 'payment') {
    put('payment', parseMoney(form.payment));
  } else {
    put('rate', parseMonthlyRate(form.rate, form.rateUnit));
    if (form.rateUnit !== 'month') inputs[`${prefix}rateUnit`] = form.rateUnit;
    const fm = parseTermMonths(form.floatingTerm, form.floatingTermUnit);
    const fr = parseMonthlyRate(form.floatingRate, form.rateUnit);
    if (fm !== null && fm > 0 && fr !== null) {
      inputs[`${prefix}floatingMonths`] = fm;
      inputs[`${prefix}floatingRate`] = fr;
      if (form.floatingTermUnit !== 'month') inputs[`${prefix}floatingTermUnit`] = form.floatingTermUnit;
    }
  }
  return inputs;
}

export function toRecordInputs(state: LaiVayState): Record<string, RecordValue> {
  return { ...formInputs(state.a, ''), ...(state.b ? formInputs(state.b, 'b.') : {}) };
}

const isKind = (value: unknown): value is LoanKind => loanKinds.some((k) => k === value);
const isUnit = (value: unknown): value is PeriodUnit => periodUnits.some((u) => u === value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function formOf(inputs: Readonly<Record<string, RecordValue>>, prefix: string): LoanForm | null {
  const get = (key: string) => inputs[`${prefix}${key}`];
  const kind = get('kind');
  if (!isKind(kind)) return null;
  const money = (value: unknown) => (isAmount(value) ? formatMoneyInput(String(value)) : '');
  const months = get('months');
  const termUnit: PeriodUnit = isUnit(get('termUnit')) ? (get('termUnit') as PeriodUnit) : 'month';
  const rate = get('rate');
  const rateUnit: PeriodUnit = isUnit(get('rateUnit')) ? (get('rateUnit') as PeriodUnit) : 'month';
  const floatingMonths = get('floatingMonths');
  const floatingTermUnit: PeriodUnit = isUnit(get('floatingTermUnit')) ? (get('floatingTermUnit') as PeriodUnit) : 'month';
  const floatingRate = get('floatingRate');
  const displayTerm = (m: unknown, u: PeriodUnit) => {
    if (typeof m !== 'number' || !Number.isFinite(m) || m <= 0) return '';
    const v = u === 'year' ? m / 12 : m;
    return String(Math.round(v * 100) / 100).replace('.', ',');
  };
  const displayRate = (r: unknown, u: PeriodUnit) => {
    if (typeof r !== 'number' || !Number.isFinite(r) || r < 0 || r >= 1) return '';
    return formatRateInput(u === 'year' ? r * 12 : r);
  };
  return {
    ...EMPTY_LOAN,
    kind,
    principal: money(get('principal')),
    months: displayTerm(months, termUnit),
    termUnit,
    rate: displayRate(rate, rateUnit),
    rateUnit,
    floatingTerm: displayTerm(floatingMonths, floatingTermUnit),
    floatingTermUnit,
    floatingRate: displayRate(floatingRate, rateUnit),
    payment: money(get('payment')),
    fees: money(get('fees')),
  };
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): LaiVayState {
  return { a: formOf(inputs, '') ?? EMPTY_STATE.a, b: formOf(inputs, 'b.'), active: 'a' };
}

/** Con số chính của bản ghi: tổng chi phí vay (lãi cộng phí) của khoản thứ nhất. */
export function headlineOf(view: LoanView): RecordHeadline {
  return { value: 'ok' in view && view.ok ? view.totalCost : 0, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>): RecordHeadline {
  return headlineOf(computeLoan(fromRecordInputs(inputs).a));
}

export function draftOf(name: string, state: LaiVayState): RecordDraft {
  const view = computeLoan(state.a);
  const months = parseTermMonths(state.a.months, state.a.termUnit);
  return {
    moduleId: MODULE_ID,
    name,
    detail: t('modules.lai-vay.detail', {
      amount: formatMoney(parseMoney(state.a.principal) ?? 0),
      months: months === null ? '0' : String(months).replace('.', ','),
    }),
    inputs: toRecordInputs(state),
    headline: headlineOf(view),
  };
}

export function formOfSlot(state: LaiVayState, slot: LoanSlot): LoanForm {
  return slot === 'b' && state.b ? state.b : state.a;
}
