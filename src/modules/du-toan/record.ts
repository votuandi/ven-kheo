// Chuyển trạng thái màn Dự toán thành phép tính, hạng mục báo giá và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import { constructionNormsOf, type ConstructionNorms, type FeeTable } from '@/core/fee-table';
import type { QuoteLineHandoff } from '@/core/handoff';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcJob, estimateCost, type Job, type JobResult } from './calc';
import { DEFAULT_COATS, fieldsOf, JOB_KINDS, MODULE_ID, sizeFieldsOf, type DuToanState, type EstimateItem, type FieldSpec, type JobKind, type JobTexts, type Texts } from './schema';

export function readField(spec: FieldSpec, text: string | undefined): number | null {
  const value = text ?? '';
  switch (spec.kind) {
    case 'money':
      return parseMoney(value);
    case 'percent':
      return parseRateInput(value);
    case 'quantity':
      return parseDecimalInput(value, QUANTITY_INPUT);
  }
}

export function writeField(spec: FieldSpec, value: number): string {
  switch (spec.kind) {
    case 'money':
      return formatMoneyInput(String(value));
    case 'percent':
      return formatRateInput(value);
    case 'quantity':
      return formatQuantity(value);
  }
}

/** Ô trống của một loại việc; ô định mức điền sẵn định mức đang dùng (AC 4), số lớp sơn điền sẵn 2. */
export function defaultTexts(kind: JobKind, norms: ConstructionNorms): Texts {
  const texts: Texts = {};
  for (const spec of fieldsOf(kind)) texts[spec.key] = spec.norm ? writeField(spec, norms[spec.norm]) : '';
  if (kind === 'paint') texts.coats = String(DEFAULT_COATS);
  return texts;
}

export function emptyJobTexts(norms: ConstructionNorms): JobTexts {
  return { floor: defaultTexts('floor', norms), wall: defaultTexts('wall', norms), paint: defaultTexts('paint', norms), concrete: defaultTexts('concrete', norms) };
}

/** Số đã nhập của một loại việc; ô trống hoặc sai dạng thì bỏ. */
export function valuesOf(kind: JobKind, texts: Texts): Record<string, number> {
  const values: Record<string, number> = {};
  for (const spec of fieldsOf(kind)) {
    const value = readField(spec, texts[spec.key]);
    if (value !== null) values[spec.key] = value;
  }
  return values;
}

/** Ô kích thước xóa trắng, giữ định mức, quy cách và giá: để nhập phòng tiếp theo sau khi thêm vào dự toán. */
export function clearSizes(kind: JobKind, texts: Texts): Texts {
  const next = { ...texts };
  for (const spec of sizeFieldsOf(kind)) next[spec.key] = '';
  return next;
}

/** Số đã nhập thành một việc để tính; ô trống tính là 0. */
export function jobOf(kind: JobKind, values: Readonly<Record<string, number>>): Job {
  const v = (key: string) => values[key] ?? 0;
  switch (kind) {
    case 'floor':
    case 'wall':
      return {
        kind,
        length: v(kind === 'floor' ? 'length' : 'wallLength'),
        width: v(kind === 'floor' ? 'width' : 'height'),
        openingsArea: kind === 'wall' ? v('openingsArea') : 0,
        tileLengthCm: v('tileLengthCm'),
        tileWidthCm: v('tileWidthCm'),
        wasteRate: v('wasteRate'),
        tilesPerBox: v('tilesPerBox'),
        boxPrice: v('boxPrice'),
      };
    case 'paint':
      return {
        kind,
        perimeter: v('perimeter'),
        height: v('height'),
        openingsArea: v('openingsArea'),
        coats: v('coats'),
        coverageM2PerLitre: v('coverageM2PerLitre'),
        litresPerCan: v('litresPerCan'),
        canPrice: v('canPrice'),
      };
    case 'concrete':
      return {
        kind,
        length: v('length'),
        width: v('width'),
        thicknessCm: v('thicknessCm'),
        wasteRate: v('wasteRate'),
        cementKgPerM3: v('cementKgPerM3'),
        sandM3PerM3: v('sandM3PerM3'),
        stoneM3PerM3: v('stoneM3PerM3'),
        cementBagKg: v('cementBagKg'),
        bagPrice: v('bagPrice'),
        sandPrice: v('sandPrice'),
        stonePrice: v('stonePrice'),
      };
  }
}

export function computeItem(item: EstimateItem): JobResult {
  return calcJob(jobOf(item.kind, item.values));
}

export function currentItem(state: DuToanState): EstimateItem {
  return { kind: state.kind, values: valuesOf(state.kind, state.texts[state.kind]) };
}

const q = formatQuantity;
const sizeOf = (values: Readonly<Record<string, number>>) =>
  t('modules.du-toan.size', { length: q(values.tileLengthCm ?? 0), width: q(values.tileWidthCm ?? 0) });

/** Tên và dòng phụ của một việc trong thẻ "Đã có trong dự toán". */
export function describeItem(item: EstimateItem, outcome: JobResult): { title: string; detail: string; quantity: string } {
  switch (outcome.kind) {
    case 'floor':
    case 'wall':
      return {
        title: t(`modules.du-toan.item.${outcome.kind}`, { size: sizeOf(item.values) }),
        detail: t(`modules.du-toan.item.${outcome.kind}Detail`, { area: q(outcome.result.netArea) }),
        quantity: t('modules.du-toan.result.boxes', { boxes: outcome.result.boxes }),
      };
    case 'paint':
      return {
        title: t('modules.du-toan.item.paint', { coats: q(item.values.coats ?? 0) }),
        detail: t('modules.du-toan.item.paintDetail', { area: q(outcome.result.paintArea) }),
        quantity: t('modules.du-toan.result.litres', { litres: q(outcome.result.litres) }),
      };
    case 'concrete':
      return {
        title: t('modules.du-toan.item.concrete', { volume: q(outcome.result.volume) }),
        detail: t('modules.du-toan.item.concreteDetail', { sand: q(outcome.result.sandM3), stone: q(outcome.result.stoneM3) }),
        quantity: t('modules.du-toan.result.bags', { bags: outcome.result.cementBags }),
      };
  }
}

/** Các hạng mục báo giá của một việc, theo đơn vị bán; bỏ dòng có số lượng 0. */
export function quoteLinesOf(item: EstimateItem, outcome: JobResult): QuoteLineHandoff[] {
  const lines: QuoteLineHandoff[] = [];
  for (const line of outcome.lines) {
    if (!(line.quantity > 0)) continue;
    switch (line.material) {
      case 'tiles':
        lines.push({ name: t(outcome.kind === 'wall' ? 'modules.du-toan.quote.wall' : 'modules.du-toan.quote.floor', { size: sizeOf(item.values) }), unit: t('modules.du-toan.quoteUnits.box'), quantity: line.quantity, unitPrice: line.unitPrice });
        break;
      case 'paint':
        lines.push({ name: t('modules.du-toan.quote.paint', { perCan: q(item.values.litresPerCan ?? 0) }), unit: t('modules.du-toan.quoteUnits.can'), quantity: line.quantity, unitPrice: line.unitPrice });
        break;
      case 'cement':
        lines.push({ name: t('modules.du-toan.quote.cement', { kg: q(item.values.cementBagKg ?? 0) }), unit: t('modules.du-toan.quoteUnits.bag'), quantity: line.quantity, unitPrice: line.unitPrice });
        break;
      case 'sand':
      case 'stone':
        lines.push({ name: t(`modules.du-toan.quote.${line.material}`), unit: t('modules.du-toan.quoteUnits.m3'), quantity: line.quantity, unitPrice: line.unitPrice });
        break;
    }
  }
  return lines;
}

/** Hạng mục chuyển sang Báo giá: các việc đã thêm vào dự toán, cộng việc đang nhập nếu đã ra số. */
export function estimateQuoteLines(state: DuToanState): QuoteLineHandoff[] {
  const current = currentItem(state);
  const outcome = computeItem(current);
  const items = outcome.ready && !outcome.openingsInvalid ? [...state.items, current] : state.items;
  return items.flatMap((item) => quoteLinesOf(item, computeItem(item)));
}

const isJobKind = (value: unknown): value is JobKind => typeof value === 'string' && (JOB_KINDS as readonly string[]).includes(value);

function readValues(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const values: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value)) if (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0) values[key] = entry;
  return values;
}

function readJson(value: RecordValue | undefined): unknown {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function toRecordInputs(state: DuToanState): Record<string, RecordValue> {
  const jobs: Partial<Record<JobKind, Record<string, number>>> = {};
  for (const kind of JOB_KINDS) jobs[kind] = valuesOf(kind, state.texts[kind]);
  return { kind: state.kind, jobs: JSON.stringify(jobs), items: JSON.stringify(state.items) };
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>, norms: ConstructionNorms): DuToanState {
  const texts = emptyJobTexts(norms);
  const jobs = readJson(inputs.jobs);
  if (typeof jobs === 'object' && jobs !== null) {
    for (const kind of JOB_KINDS) {
      const values = readValues((jobs as Record<string, unknown>)[kind]);
      for (const spec of fieldsOf(kind)) {
        const value = values[spec.key];
        texts[kind][spec.key] = value === undefined ? (spec.norm ? texts[kind][spec.key] ?? '' : '') : writeField(spec, value);
      }
    }
  }
  const rawItems = readJson(inputs.items);
  const items: EstimateItem[] = Array.isArray(rawItems)
    ? rawItems.flatMap((raw: unknown) => {
        if (typeof raw !== 'object' || raw === null) return [];
        const { kind, values } = raw as Record<string, unknown>;
        return isJobKind(kind) ? [{ kind, values: readValues(values) }] : [];
      })
    : [];
  return { kind: isJobKind(inputs.kind) ? inputs.kind : 'floor', texts, items };
}

/** Tiền vật tư của cả dự toán: các việc đã thêm, cộng việc đang nhập nếu chưa thêm. */
export function totalOf(state: DuToanState): number {
  const current = computeItem(currentItem(state));
  const results = state.items.map(computeItem);
  return estimateCost(current.ready && !current.openingsInvalid ? [...results, current] : results);
}

export function headlineOf(state: DuToanState): RecordHeadline {
  return { value: totalOf(state), kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>, fees: FeeTable): RecordHeadline {
  // Bản ghi giữ cả định mức đã nhập; định mức hiện hành chỉ điền ô bị thiếu.
  return headlineOf(fromRecordInputs(inputs, constructionNormsOf(fees)));
}

export function draftOf(name: string, state: DuToanState): RecordDraft {
  const count = state.items.length + (computeItem(currentItem(state)).ready ? 1 : 0);
  const total = totalOf(state);
  return {
    moduleId: MODULE_ID,
    name,
    detail: t('modules.du-toan.detail', { count, total: formatMoney(total) }),
    inputs: toRecordInputs(state),
    headline: { value: total, kind: 'amount' },
  };
}
