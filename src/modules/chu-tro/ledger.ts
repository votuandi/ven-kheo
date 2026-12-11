// Sổ chỉ số của Chủ trọ: đọc thiết lập và số liệu tháng đã lưu, tìm chỉ số cũ, dựng phiếu thu. Hàm thuần.
import type { BusinessDocument } from '@/core/document';
import { t } from '@/core/i18n';
import { formatNumber } from '@/core/money';
import type { PreferenceValue } from '@/core/preferences';

import { monthSummary, roomBill, type MonthSummary, type RoomBill, type RoomBillInput } from './calc';
import { meters, REMINDER_MAX_DAY, type FixedFee, type Meter, type Months, type Pricing, type Reminder, type Room, type RoomMonth, type RoomStatus, type Setup } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const nullableWhole = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null);

export const emptySetup: Setup = { electricRate: 0, waterMode: 'person', waterRate: 0, fixedFees: [], rooms: [], reminder: null };

function parseRoom(value: unknown): Room | null {
  if (!isObject(value) || typeof value.id !== 'string' || text(value.name).trim() === '') return null;
  const start = isObject(value.start) ? value.start : {};
  return {
    id: value.id,
    name: text(value.name),
    tenant: text(value.tenant),
    rent: whole(value.rent),
    people: whole(value.people),
    start: { electric: whole(start.electric), water: whole(start.water) },
  };
}

function parseFee(value: unknown): FixedFee | null {
  if (!isObject(value) || typeof value.id !== 'string') return null;
  return { id: value.id, name: text(value.name), amount: whole(value.amount) };
}

export function parseReminder(value: unknown): Reminder | null {
  if (!isObject(value)) return null;
  const day = whole(value.day);
  const hour = whole(value.hour, -1);
  if (day < 1 || day > REMINDER_MAX_DAY || hour < 0 || hour > 23) return null;
  return { day, hour };
}

/** Thiết lập đã lưu; thiếu hay hỏng thì là thiết lập trống. */
export function readSetup(value: PreferenceValue | undefined): Setup {
  if (!isObject(value)) return emptySetup;
  const list = <T,>(raw: unknown, parse: (item: unknown) => T | null) =>
    Array.isArray(raw) ? raw.map(parse).filter((item): item is T => item !== null) : [];
  return {
    electricRate: whole(value.electricRate),
    waterMode: value.waterMode === 'cubic' ? 'cubic' : 'person',
    waterRate: whole(value.waterRate),
    fixedFees: list(value.fixedFees, parseFee),
    rooms: list(value.rooms, parseRoom),
    reminder: parseReminder(value.reminder),
  };
}

export const emptyRoomMonth: RoomMonth = {
  reading: { electric: null, water: null },
  restart: { electric: null, water: null },
  skipped: false,
  sentAt: null,
  paidAt: null,
  pricing: null,
};

function parsePricing(value: unknown): Pricing | null {
  if (!isObject(value)) return null;
  const old = isObject(value.old) ? value.old : {};
  return {
    rent: whole(value.rent),
    people: whole(value.people),
    electricRate: whole(value.electricRate),
    waterMode: value.waterMode === 'cubic' ? 'cubic' : 'person',
    waterRate: whole(value.waterRate),
    fixedFees: Array.isArray(value.fixedFees) ? value.fixedFees.map(parseFee).filter((fee): fee is FixedFee => fee !== null) : [],
    old: { electric: whole(old.electric), water: whole(old.water) },
  };
}

function parseRoomMonth(value: unknown): RoomMonth {
  if (!isObject(value)) return emptyRoomMonth;
  const reading = isObject(value.reading) ? value.reading : {};
  const restart = isObject(value.restart) ? value.restart : {};
  const time = (raw: unknown) => (typeof raw === 'number' && Number.isFinite(raw) ? raw : null);
  return {
    reading: { electric: nullableWhole(reading.electric), water: nullableWhole(reading.water) },
    restart: { electric: nullableWhole(restart.electric), water: nullableWhole(restart.water) },
    skipped: value.skipped === true,
    sentAt: time(value.sentAt),
    paidAt: time(value.paidAt),
    pricing: parsePricing(value.pricing),
  };
}

const MONTH_KEY = /^\d{4}-\d{2}$/;

/** Sổ tháng đã lưu; tháng hay phòng hỏng thì bỏ. */
export function readMonths(value: PreferenceValue | undefined): Months {
  if (!isObject(value)) return {};
  const months: Record<string, Record<string, RoomMonth>> = {};
  for (const [key, rooms] of Object.entries(value)) {
    if (!MONTH_KEY.test(key) || !isObject(rooms)) continue;
    months[key] = Object.fromEntries(Object.entries(rooms).map(([id, room]) => [id, parseRoomMonth(room)]));
  }
  return months;
}

/** Tháng chứa thời điểm `ms` theo giờ máy: `2026-11`. */
export function monthOf(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [year = 0, month = 1] = key.split('-').map(Number);
  const index = year * 12 + (month - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** `2026-11` → `11/2026`. */
export function monthLabel(key: string): string {
  const [year, month] = key.split('-');
  return `${month}/${year}`;
}

export function roomMonth(months: Months, key: string, roomId: string): RoomMonth {
  return months[key]?.[roomId] ?? emptyRoomMonth;
}

/** Ghi số liệu một phòng trong một tháng, trả sổ mới. */
export function updateRoomMonth(months: Months, key: string, roomId: string, change: (prev: RoomMonth) => RoomMonth): Months {
  return { ...months, [key]: { ...months[key], [roomId]: change(roomMonth(months, key, roomId)) } };
}

/**
 * Chỉ số chốt gần nhất trước tháng `key` (AC 3): chỉ số mới của tháng có nhập gần nhất. Tháng phòng bỏ qua không
 * tính, nên chỉ số trước khi phòng trống chuyển nguyên sang tháng sau (AC 4). Chưa có tháng nào thì là chỉ số lúc
 * thiết lập phòng.
 */
export function previousReading(room: Room, months: Months, key: string, meter: Meter): number {
  const earlier = Object.keys(months)
    .filter((month) => month < key)
    .sort()
    .reverse();
  for (const month of earlier) {
    const entry = months[month]?.[room.id];
    const reading = entry?.reading[meter];
    if (entry && !entry.skipped && reading !== null && reading !== undefined) return reading;
  }
  return room.start[meter];
}

/** Chỉ số cũ dùng để tính tháng `key`: chỉ số đầu công tơ mới nếu đã thay, không thì chỉ số chốt trước đó. */
export function oldReading(room: Room, months: Months, key: string, meter: Meter): number {
  return roomMonth(months, key, room.id).restart[meter] ?? previousReading(room, months, key, meter);
}

export type RoomState = {
  room: Room;
  entry: RoomMonth;
  /** Giá đang dùng: bản đã chốt nếu có, không thì theo thiết lập và sổ hiện tại. */
  pricing: Pricing;
  /** Chỉ số cũ của tháng: số đầu công tơ mới nếu đã thay, không thì chỉ số chốt trước đó. */
  old: Record<Meter, number>;
  /** Phiếu của tháng; `null` khi chưa nhập đủ chỉ số hoặc phòng bỏ qua. */
  bill: RoomBill | null;
  status: RoomStatus;
};

/** Phòng cần nhập những công tơ nào: nước theo người thì chỉ có điện. */
export function metersOf(pricing: Pick<Pricing, 'waterMode'>): readonly Meter[] {
  return pricing.waterMode === 'cubic' ? meters : ['electric'];
}

/** Giá và chỉ số cũ theo thiết lập và sổ hiện tại. */
export function currentPricing(setup: Setup, months: Months, key: string, room: Room): Pricing {
  return {
    rent: room.rent,
    people: room.people,
    electricRate: setup.electricRate,
    waterMode: setup.waterMode,
    waterRate: setup.waterRate,
    fixedFees: setup.fixedFees,
    // Chỉ số chốt tháng trước, chưa tính thay công tơ: thay công tơ sau khi chốt giá vẫn áp dụng.
    old: { electric: previousReading(room, months, key, 'electric'), water: previousReading(room, months, key, 'water') },
  };
}

export function billInput(pricing: Pricing, old: Record<Meter, number>, reading: Record<Meter, number>): RoomBillInput {
  return {
    rent: pricing.rent,
    electric: { old: old.electric, new: reading.electric },
    electricRate: pricing.electricRate,
    water:
      pricing.waterMode === 'cubic'
        ? { mode: 'cubic', reading: { old: old.water, new: reading.water }, rate: pricing.waterRate }
        : { mode: 'person', people: pricing.people, perPerson: pricing.waterRate },
    fixedFees: pricing.fixedFees.map((fee) => fee.amount),
  };
}

export function roomState(setup: Setup, months: Months, key: string, room: Room): RoomState {
  const entry = roomMonth(months, key, room.id);
  const pricing = entry.pricing ?? currentPricing(setup, months, key, room);
  const old = { electric: entry.restart.electric ?? pricing.old.electric, water: entry.restart.water ?? pricing.old.water };
  const reading = {
    electric: entry.reading.electric,
    water: pricing.waterMode === 'cubic' ? entry.reading.water : old.water,
  };
  const bill =
    entry.skipped || reading.electric === null || reading.water === null
      ? null
      : roomBill(billInput(pricing, old, { electric: reading.electric, water: reading.water }));
  const status: RoomStatus = entry.skipped
    ? 'skipped'
    : bill === null
      ? 'pending'
      : bill.status !== 'ok'
        ? 'error'
        : entry.paidAt !== null
          ? 'paid'
          : entry.sentAt !== null
            ? 'sent'
            : 'entered';
  return { room, entry, pricing, old, bill, status };
}

/** Chốt giá của phòng trong tháng (khi gửi phiếu, khi thu tiền); đã chốt rồi thì giữ nguyên. */
export function freezePricing(entry: RoomMonth, pricing: Pricing): RoomMonth {
  return entry.pricing ? entry : { ...entry, pricing };
}

/** Xóa phòng khỏi sổ tháng khi xóa phòng trong thiết lập. */
export function removeRoomMonths(months: Months, roomId: string): Months {
  const next: Record<string, Readonly<Record<string, RoomMonth>>> = {};
  for (const [key, rooms] of Object.entries(months)) {
    const { [roomId]: _removed, ...rest } = rooms;
    if (Object.keys(rest).length > 0) next[key] = rest;
  }
  return next;
}

export function monthStates(setup: Setup, months: Months, key: string): RoomState[] {
  return setup.rooms.map((room) => roomState(setup, months, key, room));
}

/** Tổng tháng (AC 5): phòng bỏ qua không tính; phòng đã thu tính theo phiếu đang có. */
export function summarizeMonth(states: readonly RoomState[]): MonthSummary {
  return monthSummary(
    states
      .filter((state) => state.status !== 'skipped')
      .map((state) => ({ paid: state.entry.paidAt !== null, total: state.bill?.status === 'ok' ? state.bill.total : null })),
  );
}

/** Phiếu thu tiền trọ in ra PDF có VietQR (US-15): một dòng mỗi khoản, đúng tổng của phiếu. */
export function rentDocument(state: RoomState, key: string, issuedAt: number): BusinessDocument | null {
  const { bill, room, old, pricing } = state;
  if (bill?.status !== 'ok') return null;
  const [year = '', month = ''] = key.split('-');
  const electricNew = old.electric + bill.electricUsed;
  const lines = [
    { name: t('modules.chu-tro.bill.rent'), quantity: 1, amount: bill.rent },
    {
      name: t('modules.chu-tro.document.electric', { old: formatNumber(old.electric), new: formatNumber(electricNew) }),
      quantity: bill.electricUsed,
      amount: bill.electric,
    },
    bill.waterUsed === null
      ? { name: t('modules.chu-tro.document.waterPeople'), quantity: pricing.people, amount: bill.water }
      : {
          name: t('modules.chu-tro.document.waterCubic', { old: formatNumber(old.water), new: formatNumber(old.water + bill.waterUsed) }),
          quantity: bill.waterUsed,
          amount: bill.water,
        },
    ...pricing.fixedFees.map((fee) => ({ name: fee.name || t('modules.chu-tro.bill.fixed'), quantity: 1, amount: fee.amount })),
  ];
  return {
    kind: 'rent',
    number: `${room.name}-${month}${year}`,
    issuedAt,
    customer: room.tenant.trim() || t('modules.chu-tro.room', { name: room.name }),
    lines,
    note: t('modules.chu-tro.document.note', { room: room.name, month: monthLabel(key) }),
  };
}
