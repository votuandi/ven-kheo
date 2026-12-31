import { formatDateTime, monthCalendar, parseDateTime, periodLabel, periodRange, periodSummary, shiftPeriod } from './calc';
import { addCategory, addTag, emptyBook, filteredItems, readBook, removeCategory, removeItem, removeTag, restoreItem, upsertItem } from './ledger';
import type { ExpenseCategory, ExpenseItem, ExpenseTag } from './schema';

// Thứ Sáu, 11/12/2026 14:00 (Q4/2026, tuần 07/12 – 13/12)
const ANCHOR = new Date(2026, 11, 11, 14, 0, 0, 0).getTime();

const CATS: ExpenseCategory[] = [
  { id: 'c-an', name: 'Ăn uống' },
  { id: 'c-di', name: 'Đi lại' },
  { id: 'c-nha', name: 'Hóa đơn' },
];

const TAGS: ExpenseTag[] = [
  { id: 't-cv', name: 'Công việc' },
  { id: 't-gd', name: 'Gia đình' },
];

const item = (
  id: string,
  title: string,
  amount: number,
  categoryId: string,
  at: number,
  tagIds: string[] = [],
  location = '',
  note = '',
): ExpenseItem => ({ id, title, amount, categoryId, tagIds, location, note, at });

describe('chi-tieu calc', () => {
  it('tính đúng khung thời gian cho cả 5 chu kỳ: ngày, tuần (T2–CN), tháng, quý, năm', () => {
    expect(periodLabel('day', ANCHOR)).toBe('11/12/2026');
    expect(periodLabel('week', ANCHOR)).toBe('07/12 – 13/12');
    expect(periodLabel('month', ANCHOR)).toBe('12/2026');
    expect(periodLabel('quarter', ANCHOR)).toBe('Q4/2026');
    expect(periodLabel('year', ANCHOR)).toBe('2026');

    // Chủ nhật 13/12/2026 vẫn thuộc tuần bắt đầu từ Thứ 2 07/12/2026
    const sunday = new Date(2026, 11, 13, 22, 0).getTime();
    expect(periodRange('week', sunday)).toEqual(periodRange('week', ANCHOR));

    // Dịch kỳ trước
    expect(periodLabel('day', shiftPeriod('day', ANCHOR, -1))).toBe('10/12/2026');
    expect(periodLabel('week', shiftPeriod('week', ANCHOR, -1))).toBe('30/11 – 06/12');
    expect(periodLabel('month', shiftPeriod('month', ANCHOR, -1))).toBe('11/2026');
    expect(periodLabel('quarter', shiftPeriod('quarter', ANCHOR, -1))).toBe('Q3/2026');
    expect(periodLabel('year', shiftPeriod('year', ANCHOR, -1))).toBe('2025');
  });

  it('thống kê và đối chiếu kỳ hiện tại so với kỳ trước cho cả 5 chu kỳ', () => {
    const items: ExpenseItem[] = [
      // Hôm nay 11/12/2026
      item('1', 'Cơm trưa', 55000, 'c-an', new Date(2026, 11, 11, 12, 0).getTime(), ['t-cv'], 'Quán cơm Quận 1'),
      item('2', 'Đổ xăng', 80000, 'c-di', new Date(2026, 11, 11, 17, 30).getTime(), ['t-cv']),
      // Hôm qua 10/12/2026 (cùng tuần, khác ngày)
      item('3', 'Cà phê', 45000, 'c-an', new Date(2026, 11, 10, 8, 30).getTime(), ['t-cv']),
      // Tuần trước 02/12/2026 (cùng tháng 12, khác tuần)
      item('4', 'Tiền điện', 600000, 'c-nha', new Date(2026, 11, 2, 10, 0).getTime(), ['t-gd']),
      // Tháng trước 15/11/2026 (cùng Q4, khác tháng)
      item('5', 'Ăn tối gia đình', 400000, 'c-an', new Date(2026, 10, 15, 19, 0).getTime(), ['t-gd']),
      // Quý trước 20/08/2026 (cùng năm 2026, khác quý)
      item('6', 'Bảo dưỡng xe', 500000, 'c-di', new Date(2026, 7, 20, 9, 0).getTime(), []),
      // Năm trước 10/12/2025
      item('7', 'Mua quà Tết', 1000000, '', new Date(2025, 11, 10, 15, 0).getTime(), ['t-gd']),
    ];

    // Hàng ngày: 11/12 (135.000) vs 10/12 (45.000) => +90.000 (+200%)
    const day = periodSummary(items, CATS, TAGS, 'day', ANCHOR, 'Chưa phân nhóm');
    expect(day.total).toBe(135000);
    expect(day.previousTotal).toBe(45000);
    expect(day.delta).toBe(90000);
    expect(day.deltaPercent).toBe(200);
    expect(day.trend).toHaveLength(7);

    // Hàng tuần: 07–13/12 (180.000) vs 30/11–06/12 (600.000) => -420.000 (-70%)
    const week = periodSummary(items, CATS, TAGS, 'week', ANCHOR, 'Chưa phân nhóm');
    expect(week.total).toBe(180000);
    expect(week.previousTotal).toBe(600000);
    expect(week.delta).toBe(-420000);
    expect(week.deltaPercent).toBe(-70);
    expect(week.trend).toHaveLength(4);

    // Hàng tháng: 12/2026 (780.000) vs 11/2026 (400.000) => +380.000 (+95%)
    const month = periodSummary(items, CATS, TAGS, 'month', ANCHOR, 'Chưa phân nhóm');
    expect(month.total).toBe(780000);
    expect(month.previousTotal).toBe(400000);
    expect(month.delta).toBe(380000);
    expect(month.deltaPercent).toBe(95);
    expect(month.trend).toHaveLength(6);

    // Hàng quý: Q4/2026 (1.180.000) vs Q3/2026 (500.000) => +680.000 (+136%)
    const quarter = periodSummary(items, CATS, TAGS, 'quarter', ANCHOR, 'Chưa phân nhóm');
    expect(quarter.total).toBe(1180000);
    expect(quarter.previousTotal).toBe(500000);
    expect(quarter.delta).toBe(680000);
    expect(quarter.deltaPercent).toBe(136);
    expect(quarter.trend).toHaveLength(4);

    // Hàng năm: 2026 (1.680.000) vs 2025 (1.000.000) => +680.000 (+68%)
    const year = periodSummary(items, CATS, TAGS, 'year', ANCHOR, 'Chưa phân nhóm');
    expect(year.total).toBe(1680000);
    expect(year.previousTotal).toBe(1000000);
    expect(year.delta).toBe(680000);
    expect(year.deltaPercent).toBe(68);
    expect(year.trend).toHaveLength(3);

    // Bất biến: tổng các nhóm trong kỳ luôn bằng đúng tổng kỳ
    for (const summary of [day, week, month, quarter, year]) {
      const sumCategories = summary.byCategory.reduce((s, c) => s + c.total, 0);
      expect(sumCategories).toBe(summary.total);
    }
  });

  it('định dạng/phân tích ngày giờ và quản lý ledger nhóm, tags, khoản chi', () => {
    expect(formatDateTime(ANCHOR)).toBe('14:00 11/12/2026');
    expect(parseDateTime('14:00 11/12/2026', ANCHOR)).toBe(ANCHOR);
    expect(parseDateTime('99:99 11/12/2026', ANCHOR)).toBeNull();

    let book = addCategory(emptyBook, { id: 'c1', name: 'Ăn uống' });
    book = addCategory(book, { id: 'c2', name: 'ăn uống' }); // trùng tên -> bỏ qua
    expect(book.categories).toHaveLength(1);

    book = addTag(book, { id: 't1', name: 'Cần thiết' });
    const e1 = item('e1', 'Phở bò', 60000, 'c1', ANCHOR, ['t1'], 'Quận 3', 'Ăn sáng');
    book = upsertItem(book, e1);
    expect(filteredItems(book, { categoryId: 'c1', tagId: 't1' })).toHaveLength(1);

    const withoutTag = removeTag(book, 't1');
    expect(withoutTag.items[0]?.tagIds).toEqual([]);

    const withoutCat = removeCategory(book, 'c1');
    expect(withoutCat.items[0]?.categoryId).toBe('');

    const deleted = removeItem(book, 'e1');
    expect(deleted.items).toHaveLength(0);
    const restored = restoreItem(deleted, e1, 0);
    expect(restored.items).toHaveLength(1);

    const parsed = readBook({
      categories: [{ id: 'c1', name: 'Ăn uống' }, { id: 'bad', name: '' }],
      tags: [{ id: 't1', name: 'Tag 1' }],
      items: [e1, { id: 'bad', title: 'x', amount: -5, at: ANCHOR }],
    });
    expect(parsed.categories).toHaveLength(1);
    expect(parsed.items).toHaveLength(1);
  });
});

describe('lịch chi tiêu theo tháng', () => {
  const income = (id: string, amount: number, at: number): ExpenseItem => ({ ...item(id, 'Lương', amount, '', at), kind: 'income' });

  it('xếp ngày theo tuần T2–CN và cộng thu, chi từng ngày', () => {
    const items = [
      item('a', 'Cà phê', 45000, '', new Date(2026, 11, 1, 0, 0).getTime()),
      item('b', 'Cơm', 65000, '', new Date(2026, 11, 1, 23, 59).getTime()),
      income('c', 12500000, new Date(2026, 11, 31, 23, 59).getTime()),
      item('ngoài tháng', 'Tết', 999000, '', new Date(2027, 0, 1, 0, 0).getTime()),
    ];
    const calendar = monthCalendar(items, ANCHOR);
    // 01/12/2026 là Thứ Ba.
    expect(calendar.weeks[0]?.map((day) => day?.day ?? null)).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true);
    const days = calendar.weeks.flat().filter((day) => day !== null);
    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ day: 1, income: 0, expense: 110000 });
    expect(days[30]).toMatchObject({ day: 31, income: 12500000, expense: 0 });
    expect(calendar).toMatchObject({ label: '12/2026', income: 12500000, expense: 110000 });
  });

  it('đúng số ngày với tháng 2 nhuận, tháng 6 tuần và tháng bắt đầu Thứ Hai', () => {
    const shape = (year: number, month: number) => {
      const { weeks } = monthCalendar([], new Date(year, month, 15).getTime());
      return [weeks.length, weeks.flat().filter((day) => day !== null).length];
    };
    expect(shape(2028, 1)).toEqual([5, 29]);
    expect(shape(2027, 1)).toEqual([4, 28]);
    expect(shape(2026, 7)).toEqual([6, 31]);
  });

  it('bất biến: tổng các ngày bằng tổng tháng, và khoản thu không lẫn vào thống kê chi', () => {
    const items = Array.from({ length: 60 }, (_, index) => {
      const at = new Date(2026, 11, 1 + (index % 31), index % 24).getTime();
      return index % 3 === 0 ? income(`i${index}`, 1000 + index, at) : item(`e${index}`, 'Chi', 500 + index, '', at);
    });
    const calendar = monthCalendar(items, ANCHOR);
    const days = calendar.weeks.flat().filter((day) => day !== null);
    expect(days.reduce((sum, day) => sum + day.income, 0)).toBe(calendar.income);
    expect(calendar.income + calendar.expense).toBe(items.reduce((sum, entry) => sum + entry.amount, 0));
    const summary = periodSummary(items, [], [], 'month', ANCHOR, 'Khác');
    expect(summary.total).toBe(calendar.expense);
    expect(summary.count).toBe(40);
  });

  it('sổ cũ không có loại thì là khoản chi, khoản thu đọc lại nguyên vẹn', () => {
    const old = item('cu', 'Cũ', 1000, '', ANCHOR);
    const saved = readBook({ categories: [], tags: [], items: [old, income('thu', 2000, ANCHOR), { ...old, id: 'la', kind: 'gì đó' }] });
    expect(saved.items.map((entry) => entry.kind)).toEqual([undefined, 'income', undefined]);
  });
});
