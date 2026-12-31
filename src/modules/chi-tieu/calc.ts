// Hàm tính thuần cho Quản lý chi tiêu: khung thời gian Ngày/Tuần/Tháng/Quý/Năm,
// thống kê tổng hợp, so sánh kỳ trước, đối chiếu theo nhóm và tags. Mọi số tiền là số nguyên đồng.
import type { ExpenseCategory, ExpenseItem, ExpensePeriod, ExpenseTag } from './schema';

export type PeriodRange = {
  /** Mốc bắt đầu kỳ (ms, bao gồm). */
  start: number;
  /** Mốc kết thúc kỳ (ms, không bao gồm: start của kỳ kế tiếp). */
  end: number;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Định dạng ngày giờ `HH:mm dd/MM/yyyy`. */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Đọc chuỗi ngày giờ `HH:mm dd/MM/yyyy` hoặc `dd/MM/yyyy`. Bỏ trống trả `fallbackNow`, sai trả `null`. */
export function parseDateTime(text: string, fallbackNow: number): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return fallbackNow;

  const fullMatch = /^(\d{1,2}):(\d{2})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (fullMatch) {
    const hour = Number(fullMatch[1]);
    const minute = Number(fullMatch[2]);
    const day = Number(fullMatch[3]);
    const month = Number(fullMatch[4]);
    const year = Number(fullMatch[5]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const d = new Date(year, month - 1, day, hour, minute, 0, 0);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    return d.getTime();
  }

  const dateOnlyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const day = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const year = Number(dateOnlyMatch[3]);
    const ref = new Date(fallbackNow);
    const d = new Date(year, month - 1, day, ref.getHours(), ref.getMinutes(), 0, 0);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    return d.getTime();
  }

  return null;
}

/** Thứ 2 đầu tuần (00:00:00.000) theo giờ máy. */
function startOfMondayWeek(d: Date): Date {
  const day = d.getDay();
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offsetToMonday, 0, 0, 0, 0);
}

/** Khung thời gian `[start, end)` của kỳ chứa `anchorAt`. */
export function periodRange(period: ExpensePeriod, anchorAt: number): PeriodRange {
  const d = new Date(anchorAt);
  switch (period) {
    case 'day': {
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
      return { start: start.getTime(), end: end.getTime() };
    }
    case 'week': {
      const start = startOfMondayWeek(d);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7, 0, 0, 0, 0);
      return { start: start.getTime(), end: end.getTime() };
    }
    case 'month': {
      const start = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, 0);
      return { start: start.getTime(), end: end.getTime() };
    }
    case 'quarter': {
      const qStartMonth = Math.floor(d.getMonth() / 3) * 3;
      const start = new Date(d.getFullYear(), qStartMonth, 1, 0, 0, 0, 0);
      const end = new Date(d.getFullYear(), qStartMonth + 3, 1, 0, 0, 0, 0);
      return { start: start.getTime(), end: end.getTime() };
    }
    case 'year': {
      const start = new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
      const end = new Date(d.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
      return { start: start.getTime(), end: end.getTime() };
    }
  }
}

/** Dịch mốc thời gian sang kỳ trước (`step = -1`) hoặc kỳ sau (`step = +1`). */
export function shiftPeriod(period: ExpensePeriod, anchorAt: number, step: number): number {
  const d = new Date(anchorAt);
  switch (period) {
    case 'day':
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + step, 12, 0, 0, 0).getTime();
    case 'week': {
      const mon = startOfMondayWeek(d);
      return new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + step * 7, 12, 0, 0, 0).getTime();
    }
    case 'month':
      return new Date(d.getFullYear(), d.getMonth() + step, 1, 12, 0, 0, 0).getTime();
    case 'quarter': {
      const qStartMonth = Math.floor(d.getMonth() / 3) * 3;
      return new Date(d.getFullYear(), qStartMonth + step * 3, 1, 12, 0, 0, 0).getTime();
    }
    case 'year':
      return new Date(d.getFullYear() + step, 0, 1, 12, 0, 0, 0).getTime();
  }
}

/** Nhãn hiển thị kỳ (ví dụ `11/12/2026`, `07/12 – 13/12`, `12/2026`, `Q4/2026`, `2026`). */
export function periodLabel(period: ExpensePeriod, anchorAt: number): string {
  const { start, end } = periodRange(period, anchorAt);
  const s = new Date(start);
  switch (period) {
    case 'day':
      return `${pad(s.getDate())}/${pad(s.getMonth() + 1)}/${s.getFullYear()}`;
    case 'week': {
      const lastDay = new Date(end - 1);
      return `${pad(s.getDate())}/${pad(s.getMonth() + 1)} – ${pad(lastDay.getDate())}/${pad(lastDay.getMonth() + 1)}`;
    }
    case 'month':
      return `${pad(s.getMonth() + 1)}/${s.getFullYear()}`;
    case 'quarter':
      return `Q${Math.floor(s.getMonth() / 3) + 1}/${s.getFullYear()}`;
    case 'year':
      return String(s.getFullYear());
  }
}

/** Nhãn ngắn cho trục biểu đồ cột. */
export function shortPeriodLabel(period: ExpensePeriod, anchorAt: number): string {
  const { start } = periodRange(period, anchorAt);
  const s = new Date(start);
  switch (period) {
    case 'day':
      return `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`;
    case 'week':
      return `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`;
    case 'month':
      return `T${s.getMonth() + 1}`;
    case 'quarter':
      return `Q${Math.floor(s.getMonth() / 3) + 1}`;
    case 'year':
      return String(s.getFullYear());
  }
}

export function isIncome(item: Pick<ExpenseItem, 'kind'>): boolean {
  return item.kind === 'income';
}

export function filterByRange(items: readonly ExpenseItem[], range: PeriodRange): ExpenseItem[] {
  return items.filter((item) => item.at >= range.start && item.at < range.end);
}

export function sumAmount(items: readonly Pick<ExpenseItem, 'amount'>[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0);
}

/** Tính % thay đổi làm tròn 1 chữ số thập phân; trả `null` khi kỳ trước bằng 0. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Tỉ trọng % (0–100) làm tròn 1 chữ số thập phân. */
export function sharePercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export type CategoryBreakdown = {
  categoryId: string;
  name: string;
  total: number;
  count: number;
  share: number;
  previousTotal: number;
  delta: number;
};

export type TagBreakdown = {
  tagId: string;
  name: string;
  total: number;
  count: number;
};

export type TrendBar = {
  anchorAt: number;
  label: string;
  total: number;
  isCurrent: boolean;
};

export type PeriodSummary = {
  period: ExpensePeriod;
  anchorAt: number;
  range: PeriodRange;
  label: string;
  previousLabel: string;
  total: number;
  count: number;
  /** Trung bình mỗi khoản chi (làm tròn đồng gần nhất), 0 nếu chưa có khoản chi. */
  average: number;
  previousTotal: number;
  delta: number;
  deltaPercent: number | null;
  byCategory: CategoryBreakdown[];
  byTag: TagBreakdown[];
  trend: TrendBar[];
};

const TREND_BUCKETS: Record<ExpensePeriod, number> = {
  day: 7,
  week: 4,
  month: 6,
  quarter: 4,
  year: 3,
};

/**
 * Thống kê và đối chiếu chi tiêu cho một kỳ, không tính khoản thu (`day` | `week` | `month` | `quarter` | `year`).
 * `uncategorizedLabel`: nhãn cho khoản chi không thuộc nhóm nào (hoặc nhóm đã xóa).
 */
export function periodSummary(
  allItems: readonly ExpenseItem[],
  categories: readonly ExpenseCategory[],
  tags: readonly ExpenseTag[],
  period: ExpensePeriod,
  anchorAt: number,
  uncategorizedLabel: string,
): PeriodSummary {
  const items = allItems.filter((item) => !isIncome(item));
  const range = periodRange(period, anchorAt);
  const prevAnchor = shiftPeriod(period, anchorAt, -1);
  const prevRange = periodRange(period, prevAnchor);

  const currentItems = filterByRange(items, range);
  const prevItems = filterByRange(items, prevRange);

  const total = sumAmount(currentItems);
  const previousTotal = sumAmount(prevItems);
  const count = currentItems.length;
  const average = count > 0 ? Math.round(total / count) : 0;
  const delta = total - previousTotal;
  const deltaPercent = percentChange(total, previousTotal);

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const currentByCat = new Map<string, { total: number; count: number }>();
  const prevByCat = new Map<string, number>();

  for (const item of currentItems) {
    const key = categoryNameById.has(item.categoryId) ? item.categoryId : '';
    const entry = currentByCat.get(key) ?? { total: 0, count: 0 };
    entry.total += item.amount;
    entry.count += 1;
    currentByCat.set(key, entry);
  }
  for (const item of prevItems) {
    const key = categoryNameById.has(item.categoryId) ? item.categoryId : '';
    prevByCat.set(key, (prevByCat.get(key) ?? 0) + item.amount);
  }

  const allCategoryKeys = new Set([...currentByCat.keys(), ...prevByCat.keys()]);
  const byCategory: CategoryBreakdown[] = [...allCategoryKeys]
    .map((key) => {
      const cur = currentByCat.get(key) ?? { total: 0, count: 0 };
      const prev = prevByCat.get(key) ?? 0;
      return {
        categoryId: key,
        name: key === '' ? uncategorizedLabel : (categoryNameById.get(key) ?? uncategorizedLabel),
        total: cur.total,
        count: cur.count,
        share: sharePercent(cur.total, total),
        previousTotal: prev,
        delta: cur.total - prev,
      };
    })
    .sort((a, b) => b.total - a.total || b.previousTotal - a.previousTotal || a.name.localeCompare(b.name, 'vi'));

  const tagNameById = new Map(tags.map((tg) => [tg.id, tg.name]));
  const tagMap = new Map<string, { total: number; count: number }>();
  for (const item of currentItems) {
    for (const tagId of item.tagIds) {
      if (!tagNameById.has(tagId)) continue;
      const entry = tagMap.get(tagId) ?? { total: 0, count: 0 };
      entry.total += item.amount;
      entry.count += 1;
      tagMap.set(tagId, entry);
    }
  }
  const byTag: TagBreakdown[] = [...tagMap.entries()]
    .map(([tagId, stat]) => ({
      tagId,
      name: tagNameById.get(tagId) ?? '',
      total: stat.total,
      count: stat.count,
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'));

  const bucketCount = TREND_BUCKETS[period];
  const trend: TrendBar[] = [];
  for (let offset = -(bucketCount - 1); offset <= 0; offset++) {
    const bucketAnchor = offset === 0 ? anchorAt : shiftPeriod(period, anchorAt, offset);
    const bucketRange = periodRange(period, bucketAnchor);
    trend.push({
      anchorAt: bucketAnchor,
      label: shortPeriodLabel(period, bucketAnchor),
      total: sumAmount(filterByRange(items, bucketRange)),
      isCurrent: offset === 0,
    });
  }

  return {
    period,
    anchorAt,
    range,
    label: periodLabel(period, anchorAt),
    previousLabel: periodLabel(period, prevAnchor),
    total,
    count,
    average,
    previousTotal,
    delta,
    deltaPercent,
    byCategory,
    byTag,
    trend,
  };
}

export type CalendarDay = {
  /** 00:00 của ngày theo giờ máy. */
  at: number;
  day: number;
  income: number;
  expense: number;
};

export type MonthCalendar = {
  label: string;
  income: number;
  expense: number;
  /** Các tuần từ Thứ Hai đến Chủ nhật; ô ngoài tháng là `null`. */
  weeks: (CalendarDay | null)[][];
};

/** Lịch tháng chứa `anchorAt`, mỗi ngày kèm tổng thu và tổng chi. */
export function monthCalendar(items: readonly ExpenseItem[], anchorAt: number): MonthCalendar {
  const range = periodRange('month', anchorAt);
  const first = new Date(range.start);
  const year = first.getFullYear();
  const month = first.getMonth();
  const dayCount = new Date(year, month + 1, 0).getDate();

  const days: CalendarDay[] = Array.from({ length: dayCount }, (_, index) => ({
    at: new Date(year, month, index + 1).getTime(),
    day: index + 1,
    income: 0,
    expense: 0,
  }));
  for (const item of filterByRange(items, range)) {
    const day = days[new Date(item.at).getDate() - 1];
    if (!day) continue;
    if (isIncome(item)) day.income += item.amount;
    else day.expense += item.amount;
  }

  const leading = (first.getDay() + 6) % 7;
  const cells: (CalendarDay | null)[] = [...Array.from({ length: leading }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));

  return {
    label: periodLabel('month', anchorAt),
    income: days.reduce((sum, day) => sum + day.income, 0),
    expense: days.reduce((sum, day) => sum + day.expense, 0),
    weeks,
  };
}
