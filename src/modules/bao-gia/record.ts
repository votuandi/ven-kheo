// Chuyển báo giá thành bản ghi đã lưu, chứng từ PDF và ngược lại.
import type { BusinessDocument } from '@/core/document';
import { t } from '@/core/i18n';
import type { RecordDraft, RecordHeadline, RecordValue, SavedRecord } from '@/core/records';
import { formatShareDate } from '@/core/share';

import { lineAmount } from './calc';
import { computeQuote, formatQuoteNumber, newQuote, parseCustomer, readLines, validUntil } from './quote';
import { MODULE_ID, quoteStatuses, type Quote, type QuoteStatus } from './schema';

type Inputs = Readonly<Record<string, RecordValue>>;

/** Danh sách hạng mục và khách lưu dạng JSON vì bản ghi chỉ giữ giá trị phẳng. */
export function toRecordInputs(quote: Quote): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = {
    number: quote.number,
    issuedAt: quote.issuedAt,
    validDays: quote.validDays,
    lines: JSON.stringify(quote.lines),
    discountKind: quote.discount.kind,
    discountValue: quote.discount.value,
    note: quote.note,
    status: quote.status,
  };
  if (quote.customer) inputs.customer = JSON.stringify(quote.customer);
  if (quote.paidAt !== null) inputs.paidAt = quote.paidAt;
  return inputs;
}

const num = (value: RecordValue | undefined, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

function parseJson(value: RecordValue | undefined): unknown {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function isQuoteStatus(value: unknown): value is QuoteStatus {
  return quoteStatuses.some((status) => status === value);
}

export function fromRecordInputs(inputs: Inputs, createdAt = 0): Quote {
  const base = newQuote(Math.max(0, Math.trunc(num(inputs.number, 0))), num(inputs.issuedAt, createdAt));
  const status = isQuoteStatus(inputs.status) ? inputs.status : 'draft';
  const paidAt = typeof inputs.paidAt === 'number' ? inputs.paidAt : null;
  return {
    ...base,
    validDays: Math.max(0, Math.trunc(num(inputs.validDays, base.validDays))),
    customer: parseCustomer(parseJson(inputs.customer)),
    lines: readLines(parseJson(inputs.lines)),
    discount: { kind: inputs.discountKind === 'percent' ? 'percent' : 'amount', value: Math.max(0, num(inputs.discountValue, 0)) },
    note: typeof inputs.note === 'string' ? inputs.note : '',
    status,
    paidAt: status === 'paid' ? (paidAt ?? base.issuedAt) : null,
  };
}

export function quoteOfRecord(record: SavedRecord): Quote {
  return fromRecordInputs(record.inputs, record.createdAt);
}

/** Con số chính của bản ghi: tổng báo giá. */
export function summarizeRecord(inputs: Inputs): RecordHeadline {
  return { value: computeQuote(fromRecordInputs(inputs)).total, kind: 'amount' };
}

/** Tên hiện trong danh sách: tên khách, chưa chọn khách thì "Báo giá 0012". */
export function quoteTitle(quote: Quote): string {
  return quote.customer?.name.trim() || t('modules.bao-gia.untitled', { number: formatQuoteNumber(quote.number) });
}

export function draftOf(quote: Quote): RecordDraft {
  return {
    moduleId: MODULE_ID,
    name: quoteTitle(quote),
    detail: t('modules.bao-gia.detail', { number: formatQuoteNumber(quote.number), status: t(`modules.bao-gia.status.${quote.status}`) }),
    inputs: toRecordInputs(quote),
    headline: { value: computeQuote(quote).total, kind: 'amount' },
  };
}

function documentBody(quote: Quote): Pick<BusinessDocument, 'number' | 'lines' | 'adjustments'> & { customer?: string } {
  const { discount } = computeQuote(quote);
  return {
    number: formatQuoteNumber(quote.number),
    ...(quote.customer?.name.trim() ? { customer: quote.customer.name.trim() } : {}),
    lines: quote.lines.map((line) => ({ name: line.name, quantity: line.quantity, amount: lineAmount(line) })),
    adjustments: discount > 0 ? [{ label: t('modules.bao-gia.discount.label'), amount: -discount }] : [],
  };
}

/** Báo giá in ra PDF (US-15): cùng hạng mục, giảm giá, tổng; cuối phiếu ghi hạn hiệu lực và ghi chú. */
export function quoteDocument(quote: Quote): BusinessDocument {
  const valid = t('modules.bao-gia.document.validUntil', { date: formatShareDate(validUntil(quote)) });
  return {
    kind: 'quote',
    issuedAt: quote.issuedAt,
    ...documentBody(quote),
    note: [valid, quote.note.trim()].filter(Boolean).join(' '),
  };
}

/** Phiếu thu chuyển từ báo giá: giữ nguyên hạng mục và giảm giá, ngày trên phiếu là ngày thu (AC 4). */
export function receiptDocument(quote: Quote, paidAt: number): BusinessDocument {
  return {
    kind: 'receipt',
    issuedAt: paidAt,
    ...documentBody(quote),
    note: t('modules.bao-gia.document.fromQuote', { number: formatQuoteNumber(quote.number), date: formatShareDate(paidAt) }),
  };
}
