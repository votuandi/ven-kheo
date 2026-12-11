import { activePeopleCount, addEntry, directionTotal, findPerson, openPeople, parseDateText, personCaption, readBook, reminderDocument, reminderMessage, removeEntry, restoreEntry } from './ledger';
import { documentTotal } from '@/core/document';
import type { Book, Entry, Person } from './schema';

const NOW = new Date(2026, 11, 11, 9).getTime();
const day = (d: number, m = 12) => new Date(2026, m - 1, d, 12).getTime();
const person = (id: string, name: string, direction: Person['direction'] = 'owedToMe'): Person => ({ id, name, direction });
const entry = (id: string, personId: string, kind: Entry['kind'], amount: number, at = day(1), note = ''): Entry => ({ id, personId, kind, amount, note, at });

const BOOK: Book = {
  people: [person('lan', 'Chị Lan'), person('ba', 'Cô Ba'), person('tu', 'Anh Tư'), person('nam', 'Bác Năm'), person('si', 'Mối sỉ', 'iOwe')],
  entries: [
    entry('1', 'lan', 'debt', 1000000),
    entry('2', 'lan', 'debt', 250000, NOW, 'Gạo, dầu ăn'),
    entry('3', 'ba', 'debt', 630000),
    entry('4', 'ba', 'payment', 200000, day(8, 11)),
    entry('5', 'tu', 'debt', 1500000),
    entry('6', 'nam', 'debt', 180000),
    entry('7', 'nam', 'payment', 180000, NOW),
    entry('8', 'si', 'debt', 2000000),
  ],
};

describe('Sổ nợ: sổ', () => {
  it('xếp người theo số tiền, bỏ người đã trả hết, tổng khách nợ 3.180.000 đ (AC 1, AC 2)', () => {
    expect(openPeople(BOOK, 'owedToMe').map((item) => [item.person.name, item.balance])).toEqual([
      ['Anh Tư', 1500000],
      ['Chị Lan', 1250000],
      ['Cô Ba', 430000],
    ]);
    expect(directionTotal(BOOK, 'owedToMe')).toEqual({ total: 3180000, count: 3 });
    expect(directionTotal(BOOK, 'iOwe')).toEqual({ total: 2000000, count: 1 });
  });

  it('giới hạn miễn phí đếm người còn nợ ở cả hai chiều (AC 5)', () => {
    expect(activePeopleCount(BOOK)).toBe(4);
  });

  it('đọc sổ hỏng thì bỏ phần hỏng', () => {
    expect(readBook(undefined)).toEqual({ people: [], entries: [] });
    const book = readBook({
      people: [{ id: 'a', name: 'An' }, { id: 'b', name: '  ' }],
      entries: [
        { id: '1', personId: 'a', kind: 'debt', amount: 5000, note: '', at: 1 },
        { id: '2', personId: 'a', kind: 'debt', amount: -5, note: '', at: 1 },
        { id: '3', personId: 'x', kind: 'debt', amount: 5, note: '', at: 1 },
      ],
    });
    expect(book.people).toEqual([person('a', 'An')]);
    expect(book.entries.map((e) => e.id)).toEqual(['1']);
  });

  it('tìm người theo tên không phân biệt hoa thường, chỉ trong cùng chiều', () => {
    expect(findPerson(BOOK, 'owedToMe', ' chị  lan ')?.id).toBe('lan');
    expect(findPerson(BOOK, 'iOwe', 'Chị Lan')).toBeUndefined();
  });

  it('xóa rồi hoàn tác trả dòng ghi về đúng chỗ (AC 4)', () => {
    const removed = removeEntry(BOOK, '2');
    expect(openPeople(removed, 'owedToMe').find((item) => item.person.id === 'lan')?.balance).toBe(1000000);
    expect(restoreEntry(removed, entry('2', 'lan', 'debt', 250000, NOW, 'Gạo, dầu ăn'), 1)).toEqual(BOOK);
    expect(restoreEntry(BOOK, entry('3', 'ba', 'debt', 630000), 2)).toBe(BOOK);
  });

  it('ghi cho người mới thêm người vào sổ', () => {
    const next = addEntry(BOOK, entry('9', 'hoa', 'debt', 50000), person('hoa', 'Chị Hoa'));
    expect(next.people).toHaveLength(6);
    expect(directionTotal(next, 'owedToMe').total).toBe(3230000);
  });

  it('dòng phụ theo lần ghi gần nhất', () => {
    expect(personCaption([entry('2', 'lan', 'debt', 250000, NOW)], NOW)).toBe('Hôm nay thêm 250.000 đ');
    expect(personCaption([entry('3', 'ba', 'debt', 630000), entry('4', 'ba', 'payment', 200000, day(8, 11))], NOW)).toBe('Ghi gần nhất 01/12 · 2 lần ghi');
    expect(personCaption([entry('3', 'ba', 'debt', 630000, day(1, 11)), entry('4', 'ba', 'payment', 200000, day(8, 11))], NOW)).toBe('Đã trả bớt 200.000 đ ngày 08/11');
  });

  it('đọc ô ngày', () => {
    expect(parseDateText('11/12/2026', NOW)).toBe(NOW);
    expect(parseDateText('8/11', NOW)).toBe(day(8, 11));
    expect(parseDateText('31/02/2026', NOW)).toBeNull();
    expect(parseDateText('hôm qua', NOW)).toBeNull();
  });
});

describe('Sổ nợ: nhắc nợ (AC 3)', () => {
  it('lời nhắc điền sẵn tên và số dư', () => {
    const text = reminderMessage('Chị Lan', 1250000);
    expect(text).toContain('Chị Lan');
    expect(text).toContain('1.250.000 đ');
  });

  it('giấy nhắc nợ có tổng đúng bằng số dư', () => {
    const doc = reminderDocument(person('ba', 'Cô Ba'), BOOK.entries.filter((e) => e.personId === 'ba'), NOW);
    expect(doc).toMatchObject({ kind: 'debt', customer: 'Cô Ba', number: '1112' });
    expect(documentTotal(doc)).toBe(430000);
    expect(doc.adjustments?.[0]?.label).toBe('Đã trả 08/11');
  });
});
