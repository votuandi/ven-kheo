import {
  addEvent,
  addGift,
  bookCsv,
  emptyBook,
  eventLabel,
  findPerson,
  foldName,
  latestEvent,
  matchesName,
  parseDate,
  personProfile,
  readBook,
  receivedSuggestion,
  removeGift,
  restoreGift,
  rowCaption,
  setRelation,
  tabRows,
  tabSummary,
} from './ledger';
import type { Book, Gift, GiftEvent, Person } from './schema';

/** Đọc CSV chuẩn (nháy kép, CRLF) để so từng ô. */
function parseCsvForTest(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const text = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else cell += ch;
  }
  return rows;
}

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const WEDDING: GiftEvent = { id: 'w', kind: 'wedding', at: day(2026, 11, 8) };
const HOUSE: GiftEvent = { id: 'h', kind: 'housewarming', at: day(2024, 3, 2) };
const person = (id: string, name: string, relation = ''): Person => ({ id, name, relation });
const gift = (id: string, personId: string, direction: Gift['direction'], amount: number, eventId: string | null, at: number): Gift => ({ id, personId, direction, amount, eventId, at });

const BOOK: Book = {
  events: [HOUSE, WEDDING],
  people: [
    person('ut', 'Cô Út', 'Họ hàng bên nội'),
    person('trang', 'Thu Trang', 'Bạn đại học'),
    person('nam', 'Hoàng Nam', 'Đồng nghiệp'),
    person('duc', 'Đức Anh', 'Bạn cấp ba'),
    person('mai', 'Mai Phương', 'Hàng xóm'),
  ],
  gifts: [
    gift('1', 'ut', 'received', 2000000, 'w', WEDDING.at),
    gift('2', 'trang', 'received', 1000000, 'w', WEDDING.at),
    gift('3', 'nam', 'received', 500000, 'w', WEDDING.at),
    gift('4', 'duc', 'received', 500000, 'w', WEDDING.at),
    gift('5', 'mai', 'received', 300000, 'w', WEDDING.at),
    gift('6', 'nam', 'given', 500000, null, day(2024, 6, 1)),
    gift('7', 'nam', 'received', 200000, 'h', HOUSE.at),
  ],
};

describe('readBook', () => {
  it('sổ thiếu hay hỏng thì trống', () => {
    expect(readBook(undefined)).toEqual(emptyBook);
    expect(readBook('x')).toEqual(emptyBook);
  });

  it('giữ dữ liệu hợp lệ, bỏ phong bì hỏng hay của người, sự kiện không còn', () => {
    const raw = {
      events: [WEDDING, { id: 'bad', kind: 'x', at: 'y' }],
      people: [person('a', 'An'), { id: 'b', name: '  ' }],
      gifts: [
        gift('1', 'a', 'received', 100000, 'w', 1),
        gift('2', 'a', 'received', 0, 'w', 1),
        gift('3', 'b', 'given', 100000, null, 1),
        gift('4', 'a', 'received', 100000, 'gone', 1),
        gift('5', 'a', 'given', 1.5, null, 1),
      ],
    };
    const book = readBook(raw);
    expect(book.events).toEqual([WEDDING]);
    expect(book.people).toEqual([person('a', 'An')]);
    expect(book.gifts.map((g) => g.id)).toEqual(['1']);
  });
});

describe('tìm tên (AC 2)', () => {
  it('bỏ dấu, hoa thường và khoảng trắng thừa', () => {
    expect(foldName('  Đức   ANH ')).toBe('duc anh');
    expect(foldName('Hoàng Nam')).toBe('hoang nam');
  });

  it('tìm không phân biệt hoa thường và dấu, theo một phần tên', () => {
    expect(matchesName('Hoàng Nam', 'hoang')).toBe(true);
    expect(matchesName('Hoàng Nam', 'NAM')).toBe(true);
    expect(matchesName('Đức Anh', 'duc a')).toBe(true);
    expect(matchesName('Mai Phương', 'phượng')).toBe(true);
    expect(matchesName('Thu Trang', 'nam')).toBe(false);
    expect(matchesName('Thu Trang', '   ')).toBe(true);
  });

  it('lọc dòng của tab theo tên', () => {
    const rows = tabRows(BOOK, 'received', 'w', 'DUC');
    expect(rows.map((row) => row.person.name)).toEqual(['Đức Anh']);
  });

  it('cùng người khi tên giống nhau không phân biệt hoa thường; khác dấu là người khác', () => {
    expect(findPerson(BOOK, ' hoàng  nam ')?.id).toBe('nam');
    expect(findPerson(BOOK, 'Hoang Nam')).toBeUndefined();
  });
});

describe('tab và tổng (AC 4)', () => {
  it('tab Đã nhận chỉ gồm phong bì của sự kiện đang chọn, nhiều tiền trước', () => {
    const rows = tabRows(BOOK, 'received', 'w', '');
    expect(rows.map((row) => row.gift.id)).toEqual(['1', '2', '4', '3', '5']);
    expect(tabSummary(rows)).toEqual({ total: 4300000, count: 5 });
  });

  it('tab Đã đi gồm mọi khoản đã đi', () => {
    const rows = tabRows(BOOK, 'given', 'w', '');
    expect(tabSummary(rows)).toEqual({ total: 500000, count: 1 });
  });

  it('tổng bằng tổng các dòng đang hiển thị sau khi lọc', () => {
    const rows = tabRows(BOOK, 'received', 'w', 'an');
    expect(rows.map((row) => row.gift.id)).toEqual(['2', '4', '3']);
    expect(tabSummary(rows).total).toBe(rows.reduce((sum, row) => sum + row.gift.amount, 0));
    expect(tabSummary(rows)).toEqual({ total: 2000000, count: 3 });
  });

  it('chưa có sự kiện thì tab Đã nhận trống', () => {
    expect(tabRows(BOOK, 'received', null, '')).toEqual([]);
  });
});

describe('hồ sơ một người (AC 3)', () => {
  it('gồm khoản đã nhận qua mọi sự kiện và khoản đã đi, mới nhất trước', () => {
    const profile = personProfile(BOOK, 'nam');
    expect(profile.received.map((item) => [item.gift.id, item.event?.id])).toEqual([
      ['3', 'w'],
      ['7', 'h'],
    ]);
    expect(profile.given.map((item) => item.id)).toEqual(['6']);
    expect(profile.receivedTotal).toBe(700000);
    expect(profile.givenTotal).toBe(500000);
  });

  it('dòng phụ ghi quan hệ và khoản chiều kia', () => {
    const [nam] = tabRows(BOOK, 'received', 'w', 'nam');
    expect(nam && rowCaption(BOOK, nam)).toBe('Đồng nghiệp · mình đã đi 500.000 đ năm 2024');
    const [given] = tabRows(BOOK, 'given', null, '');
    expect(given && rowCaption(BOOK, given)).toBe('Đồng nghiệp · đã mừng mình 500.000 đ năm 2026');
    const [ut] = tabRows(BOOK, 'received', 'w', 'út');
    expect(ut && rowCaption(BOOK, ut)).toBe('Họ hàng bên nội');
  });
});

describe('gợi ý số tiền khi đi mừng', () => {
  it('lấy số người đó mừng mình gần nhất', () => {
    expect(receivedSuggestion(BOOK, 'hoàng nam')).toEqual({ name: 'Hoàng Nam', amount: 500000 });
  });

  it('người chưa từng mừng mình thì không gợi ý', () => {
    expect(receivedSuggestion(BOOK, 'Người lạ')).toBeNull();
    expect(receivedSuggestion(addGift(emptyBook, gift('x', 'p', 'given', 1, null, 1), person('p', 'Lan')), 'Lan')).toBeNull();
  });
});

describe('sửa sổ', () => {
  it('thêm sự kiện; sự kiện mới nhất theo ngày là mặc định', () => {
    expect(latestEvent(emptyBook)).toBeUndefined();
    expect(latestEvent(BOOK)?.id).toBe('w');
    expect(latestEvent(addEvent(BOOK, { id: 'n', kind: 'firstBirthday', at: day(2027, 1, 1) }))?.id).toBe('n');
  });

  it('nhãn sự kiện', () => {
    expect(eventLabel(WEDDING)).toBe('Đám cưới 08/11/2026');
    expect(eventLabel(HOUSE)).toBe('Tân gia 02/03/2024');
  });

  it('thêm phong bì kèm người mới; người cũ không thêm lần nữa', () => {
    const next = addGift(BOOK, gift('9', 'nam', 'received', 100000, 'w', 1), person('nam', 'Hoàng Nam'));
    expect(next.people).toHaveLength(5);
    expect(next.gifts).toHaveLength(8);
    const added = addGift(BOOK, gift('9', 'x', 'received', 100000, 'w', 1), person('x', 'Xuân'));
    expect(added.people.at(-1)?.name).toBe('Xuân');
  });

  it('xóa rồi hoàn tác đặt lại đúng chỗ', () => {
    const removed = removeGift(BOOK, '3');
    expect(removed.gifts.map((g) => g.id)).toEqual(['1', '2', '4', '5', '6', '7']);
    expect(restoreGift(removed, BOOK.gifts[2] as Gift, 2)).toEqual(BOOK);
    expect(restoreGift(BOOK, BOOK.gifts[2] as Gift, 2)).toBe(BOOK);
  });

  it('sửa quan hệ', () => {
    expect(setRelation(BOOK, 'mai', '  Hàng xóm cũ ').people.find((p) => p.id === 'mai')?.relation).toBe('Hàng xóm cũ');
  });
});

describe('xuất CSV', () => {
  it('một dòng mỗi phong bì, số tiền là số nguyên, có BOM và CRLF', () => {
    const csv = bookCsv(BOOK);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    const rows = parseCsvForTest(csv);
    expect(rows[0]).toEqual(['Tên', 'Quan hệ', 'Chiều', 'Sự kiện', 'Số tiền', 'Ngày']);
    expect(rows).toHaveLength(8);
    expect(rows).toContainEqual(['Hoàng Nam', 'Đồng nghiệp', 'Đã đi', '', '500000', '01/06/2024']);
    expect(rows).toContainEqual(['Cô Út', 'Họ hàng bên nội', 'Đã nhận', 'Đám cưới 08/11/2026', '2000000', '08/11/2026']);
  });

  it('tên bắt đầu bằng dấu bằng không thành công thức', () => {
    const book = addGift(emptyBook, gift('1', 'p', 'given', 100000, null, day(2026, 1, 1)), person('p', '=HYPERLINK("x")'));
    expect(parseCsvForTest(bookCsv(book))[1]?.[0]).toBe('\'=HYPERLINK("x")');
  });
});

describe('ô ngày của sự kiện', () => {
  const now = day(2026, 12, 11);
  it('nhận dd/mm/yyyy và dd/mm', () => {
    expect(parseDate('08/11/2026', now)).toBe(day(2026, 11, 8));
    expect(parseDate(' 8/11 ', now)).toBe(day(2026, 11, 8));
  });
  it('ngày không có thật hay sai dạng thì null', () => {
    expect(parseDate('31/02/2026', now)).toBeNull();
    expect(parseDate('hôm qua', now)).toBeNull();
  });
});
