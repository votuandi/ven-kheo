// Chuyển trạng thái màn Giá công thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import type { QuoteLineHandoff } from '@/core/handoff';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcGiaCong, type GiaCongInput, type GiaCongResult } from './calc';
import { EMPTY_TEXTS, FIELDS, MODULE_ID, type Field, type GiaCongState, type Texts } from './schema';

function readField(texts: Texts, field: Field): number | null {
  const text = texts[field];
  switch (FIELDS[field].kind) {
    case 'money':
      return parseMoney(text);
    case 'percent':
      return parseRateInput(text);
    case 'quantity':
      return parseDecimalInput(text, QUANTITY_INPUT);
  }
}

function writeField(field: Field, value: number): string {
  switch (FIELDS[field].kind) {
    case 'money':
      return formatMoneyInput(String(value));
    case 'percent':
      return formatRateInput(value);
    case 'quantity':
      return formatQuantity(value);
  }
}

export function toCalcInput(texts: Texts): GiaCongInput {
  const read = (field: Field) => readField(texts, field) ?? 0;
  const input: GiaCongInput = {
    targetIncome: read('targetIncome'),
    fixedCosts: read('fixedCosts'),
    workDays: read('workDays'),
    billableHoursPerDay: read('billableHoursPerDay'),
    contingency: read('contingency'),
  };
  const projectHours = readField(texts, 'projectHours');
  if (projectHours !== null) input.projectHours = projectHours;
  return input;
}

export function computeGiaCong(texts: Texts): GiaCongResult {
  return calcGiaCong(toCalcInput(texts));
}

/** Màn đang ở trạng thái nào: chưa đủ số, giờ tính tiền bằng 0 cần nhập lại (AC 2), hoặc có giá. */
export type Phase = 'need-inputs' | 'invalid-hours' | 'ready';

export function phaseOf(texts: Texts, result: GiaCongResult): Phase {
  const hoursTyped = texts.workDays !== '' && texts.billableHoursPerDay !== '';
  if (hoursTyped && result.hoursInvalid) return 'invalid-hours';
  const money = (readField(texts, 'targetIncome') ?? 0) + (readField(texts, 'fixedCosts') ?? 0);
  return result.hourlyRate !== null && money > 0 ? 'ready' : 'need-inputs';
}

/** Tên hạng mục khi chuyển sang Báo giá: tên dự án đã nhập, bỏ trống thì "Dự án 30 giờ". */
export function projectTitle(state: GiaCongState): string {
  const name = state.projectName.trim();
  if (name) return name;
  return t('modules.gia-cong.defaultProjectName', { hours: state.texts.projectHours || '0' });
}

/** Hạng mục báo giá: một dự án, đơn giá là giá dự án đã làm tròn (AC 4). `null` khi chưa có giá dự án. */
export function quoteLineOf(state: GiaCongState, result: GiaCongResult): QuoteLineHandoff | null {
  if (result.projectPrice === null) return null;
  return { name: projectTitle(state), unit: t('modules.gia-cong.projectUnit'), unitPrice: result.projectPrice };
}

const PROJECT_NAME_KEY = 'projectName';

export function toRecordInputs({ texts, projectName }: GiaCongState): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = {};
  for (const field of Object.values(FIELDS)) {
    const value = readField(texts, field.key);
    if (value !== null) inputs[field.key] = value;
  }
  if (projectName.trim()) inputs[PROJECT_NAME_KEY] = projectName.trim();
  return inputs;
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): GiaCongState {
  const texts: Texts = { ...EMPTY_TEXTS };
  for (const field of Object.values(FIELDS)) {
    const value = inputs[field.key];
    if (typeof value === 'number' && Number.isFinite(value)) texts[field.key] = writeField(field.key, value);
  }
  const name = inputs[PROJECT_NAME_KEY];
  return { texts, projectName: typeof name === 'string' ? name : '' };
}

/** Con số chính của bản ghi: giá mỗi giờ. */
export function headlineOf(result: GiaCongResult): RecordHeadline {
  return { value: result.hourlyRate ?? 0, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>): RecordHeadline {
  return headlineOf(computeGiaCong(fromRecordInputs(inputs).texts));
}

export function draftOf(name: string, state: GiaCongState): RecordDraft {
  const result = computeGiaCong(state.texts);
  return {
    moduleId: MODULE_ID,
    name,
    detail:
      result.projectPrice === null
        ? t('modules.gia-cong.detail', { hours: formatQuantity(result.billableHours) })
        : t('modules.gia-cong.detailProject', { price: formatMoney(result.projectPrice) }),
    inputs: toRecordInputs(state),
    headline: headlineOf(result),
  };
}
