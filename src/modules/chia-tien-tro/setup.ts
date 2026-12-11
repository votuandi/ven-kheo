// Đọc lại dữ liệu đã lưu của Chia tiền trọ và nối nó với hàm tính. Hàm thuần.
import { splitBills, type SplitMethod, type SplitResult } from './calc';
import { BILL_IDS, FIXED_BILLS, MAX_DAYS, MAX_WEIGHT, SPLIT_METHODS, type Amounts, type BillId, type Methods, type Person, type SavedBills, type Setup } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown, max: number, fallback: number) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : fallback);
const money = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0);
const isMethod = (value: unknown): value is SplitMethod => SPLIT_METHODS.includes(value as SplitMethod);

/** Cách chia mặc định của mọi khoản: theo số ngày ở, như mockup. */
export const DEFAULT_METHOD: SplitMethod = 'byDays';

export function emptyAmounts(): Amounts {
  return { room: 0, electricity: 0, water: 0, internet: 0, other: 0 };
}

function readMethods(value: unknown): Methods {
  const raw = isObject(value) ? value : {};
  const methods = {} as Record<BillId, SplitMethod>;
  for (const id of BILL_IDS) methods[id] = isMethod(raw[id]) ? raw[id] : DEFAULT_METHOD;
  return methods;
}

/** Số ngày của tháng `2026-12`. */
export function daysInMonth(month: string): number {
  const [year, mm] = month.split('-').map(Number);
  return new Date(year ?? 2000, mm ?? 1, 0).getDate();
}

/** Tháng của một mốc giờ máy, dạng `2026-12`. */
export function monthOf(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** `2026-12` → `12/2026`. */
export const monthLabel = (month: string) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

/**
 * Người ở, người đứng tên và cách chia đã lưu (AC 4). Chưa lưu gì thì có sẵn một người tên `firstName` ở đủ
 * `fullDays` ngày và đứng tên phòng. Người đứng tên không còn trong danh sách thì người đầu tiên đứng tên.
 */
export function readSetup(value: unknown, firstName: string, fullDays: number): Setup {
  const raw = isObject(value) ? value : {};
  const people: Person[] = [];
  if (Array.isArray(raw.people)) {
    for (const item of raw.people) {
      if (!isObject(item) || typeof item.id !== 'string' || typeof item.name !== 'string' || people.some((p) => p.id === item.id)) continue;
      people.push({ id: item.id, name: item.name, days: count(item.days, MAX_DAYS, fullDays), weight: count(item.weight, MAX_WEIGHT, 1) });
    }
  }
  if (!isObject(value)) people.push({ id: 'person-1', name: firstName, days: fullDays, weight: 1 });
  const holderId = typeof raw.holderId === 'string' && people.some((p) => p.id === raw.holderId) ? raw.holderId : (people[0]?.id ?? null);
  return { people, holderId, methods: readMethods(raw.methods) };
}

/** Bản lưu của cài đặt: cùng hình dạng `readSetup` đọc lại. */
export function toSetupValue(setup: Setup) {
  return {
    people: setup.people.map((p) => ({ id: p.id, name: p.name, days: p.days, weight: p.weight })),
    holderId: setup.holderId,
    methods: { ...setup.methods },
  };
}

export function readSavedBills(value: unknown): SavedBills | null {
  if (!isObject(value) || typeof value.month !== 'string' || !isObject(value.amounts)) return null;
  const raw = value.amounts;
  const amounts = {} as Record<BillId, number>;
  for (const id of BILL_IDS) amounts[id] = money(raw[id]);
  return { month: value.month, amounts };
}

/**
 * Các khoản điền sẵn khi mở tháng `month`: tháng đã lưu thì lấy đủ; tháng mới chỉ điền sẵn tiền phòng và internet
 * của tháng đã lưu gần nhất, vì điện nước đổi mỗi tháng.
 */
export function initialAmounts(saved: SavedBills | null, month: string): Amounts {
  if (saved === null) return emptyAmounts();
  if (saved.month === month) return saved.amounts;
  const amounts: Record<BillId, number> = { ...emptyAmounts() };
  for (const id of FIXED_BILLS) amounts[id] = saved.amounts[id];
  return amounts;
}

/** Mã cho người mới, không trùng mã đang có. */
export function nextPersonId(people: readonly Person[]): string {
  let n = 1;
  while (people.some((p) => p.id === `person-${n}`)) n += 1;
  return `person-${n}`;
}

/** Bỏ một người; người đó đứng tên thì người đầu còn lại đứng tên. */
export function removePerson(setup: Setup, id: string): Setup {
  const people = setup.people.filter((p) => p.id !== id);
  const holderId = setup.holderId === id || setup.holderId === null ? (people[0]?.id ?? null) : setup.holderId;
  return { ...setup, people, holderId };
}

/** Cách chia chung của mọi khoản, `null` khi các khoản chia khác nhau. */
export function commonMethod(methods: Methods): SplitMethod | null {
  const first = methods[BILL_IDS[0]];
  return BILL_IDS.every((id) => methods[id] === first) ? first : null;
}

/** Chia các khoản của tháng theo người ở và cách chia đã chọn. */
export function splitMonth(setup: Setup, amounts: Amounts): SplitResult | null {
  return splitBills({
    bills: BILL_IDS.map((id) => ({ amount: amounts[id], method: setup.methods[id] })),
    people: setup.people,
    holderIndex: setup.people.findIndex((p) => p.id === setup.holderId),
  });
}

/** Lý do chưa chia được, để màn nói cách sửa. */
export type MissingReason = 'amounts' | 'people' | 'days' | 'weights';

export function missingReason(setup: Setup, amounts: Amounts): MissingReason | null {
  if (BILL_IDS.every((id) => amounts[id] === 0)) return 'amounts';
  if (setup.people.length === 0) return 'people';
  const used = BILL_IDS.filter((id) => amounts[id] > 0).map((id) => setup.methods[id]);
  if (used.includes('byDays') && setup.people.every((p) => p.days === 0)) return 'days';
  if (used.includes('custom') && setup.people.every((p) => p.weight === 0)) return 'weights';
  return null;
}
