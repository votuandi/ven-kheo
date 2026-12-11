// Chuyển ô nhập của Lãi vay thật thành phép tính và bản ghi, và ngược lại.
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcLoan, loanKinds, type LoanInput, type LoanKind, type LoanOutcome } from './calc';
import { EMPTY_LOAN, EMPTY_STATE, MODULE_ID, type LaiVayState, type LoanForm, type LoanSlot } from './schema';

/** Ô còn trống: chưa tính, chỉ nhắc cần nhập gì. */
export type LoanView = { status: 'empty' } | LoanOutcome;

/** Số tháng gõ vào ô kỳ hạn; số lẻ (`1,5`) giữ nguyên để phép tính báo lỗi kỳ hạn. */
function parseMonths(text: string): number | null {
  return parseDecimalInput(text, QUANTITY_INPUT);
}

/** Đọc ô nhập ra đầu vào của hàm tính; `null` khi còn ô bắt buộc để trống. Phí để trống là 0 đ. */
export function toLoanInput(form: LoanForm): LoanInput | null {
  const principal = parseMoney(form.principal);
  const months = parseMonths(form.months);
  const fees = form.fees.trim() === '' ? 0 : parseMoney(form.fees);
  if (principal === null || months === null || fees === null) return null;
  if (form.kind === 'payment') {
    const payment = parseMoney(form.payment);
    return payment === null ? null : { kind: 'payment', principal, months, payment, fees };
  }
  const monthlyRate = parseRateInput(form.rate);
  return monthlyRate === null ? null : { kind: form.kind, principal, months, monthlyRate, fees };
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
  put('months', parseMonths(form.months));
  put('fees', parseMoney(form.fees));
  if (form.kind === 'payment') put('payment', parseMoney(form.payment));
  else put('rate', parseRateInput(form.rate));
  return inputs;
}

export function toRecordInputs(state: LaiVayState): Record<string, RecordValue> {
  return { ...formInputs(state.a, ''), ...(state.b ? formInputs(state.b, 'b.') : {}) };
}

const isKind = (value: unknown): value is LoanKind => loanKinds.some((k) => k === value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function formOf(inputs: Readonly<Record<string, RecordValue>>, prefix: string): LoanForm | null {
  const get = (key: string) => inputs[`${prefix}${key}`];
  const kind = get('kind');
  if (!isKind(kind)) return null;
  const money = (value: unknown) => (isAmount(value) ? formatMoneyInput(String(value)) : '');
  const months = get('months');
  const rate = get('rate');
  return {
    ...EMPTY_LOAN,
    kind,
    principal: money(get('principal')),
    months: typeof months === 'number' && Number.isFinite(months) && months > 0 ? String(months).replace('.', ',') : '',
    rate: typeof rate === 'number' && Number.isFinite(rate) && rate >= 0 && rate < 1 ? formatRateInput(rate) : '',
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
  const months = parseMonths(state.a.months);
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
