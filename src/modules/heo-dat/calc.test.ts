import { bankBalance, depositsTotal, formatDateTime, parseDateTime, savingsTotal } from './calc';
import { addBank, addDeposit, bankSummaries, depositsOf, emptyBook, readBook, removeBank, removeDeposit, renameBank, restoreDeposit } from './ledger';
import type { DepositEntry, PiggyBank } from './schema';

const NOW = new Date(2026, 11, 11, 14, 30).getTime();

const bank = (id: string, name: string, initialAmount = 0): PiggyBank => ({
  id,
  name,
  initialAmount,
  createdAt: NOW,
});

const deposit = (id: string, bankId: string, amount: number, at = NOW, note = ''): DepositEntry => ({
  id,
  bankId,
  amount,
  note,
  at,
});

describe('heo-dat calc', () => {
  it('tính số tiền hiện tại khi tiền đặt sẵn mặc định là 0', () => {
    const b = bank('b1', 'Mua xe', 0);
    expect(bankBalance(b, [])).toBe(0);
    expect(bankBalance(b, [deposit('d1', 'b1', 200000), deposit('d2', 'b1', 350000)])).toBe(550000);
  });

  it('tính số tiền hiện tại khi có tiền đặt sẵn ban đầu', () => {
    const b = bank('b1', 'Quỹ dự phòng', 1000000);
    expect(bankBalance(b, [])).toBe(1000000);
    expect(bankBalance(b, [deposit('d1', 'b1', 500000)])).toBe(1500000);
  });

  it('bất biến: tổng tiền toàn bộ sổ bằng tổng tiền đặt sẵn cộng tổng mọi lần bỏ tiền hợp lệ', () => {
    const banks = [bank('b1', 'Heo Tết', 500000), bank('b2', 'Du lịch', 0), bank('b3', 'Học phí', 2000000)];
    const deposits = [
      deposit('d1', 'b1', 100000),
      deposit('d2', 'b1', 250000),
      deposit('d3', 'b2', 750000),
      deposit('d4', 'ghost', 999999),
    ];
    const total = savingsTotal(banks, deposits);
    const sumByBank = banks.reduce(
      (sum, item) => sum + bankBalance(item, deposits.filter((d) => d.bankId === item.id)),
      0,
    );
    expect(total.total).toBe(sumByBank);
    expect(total.total).toBe(3600000);
    expect(total.bankCount).toBe(3);
    expect(total.depositCount).toBe(3);
  });

  it('định dạng và phân tích ngày giờ cụ thể HH:mm dd/MM/yyyy', () => {
    const formatted = formatDateTime(NOW);
    expect(formatted).toBe('14:30 11/12/2026');
    expect(parseDateTime('14:30 11/12/2026', NOW)).toBe(NOW);
    expect(parseDateTime('', NOW)).toBe(NOW);
    expect(parseDateTime('09:05 03/08/2026', NOW)).toBe(new Date(2026, 7, 3, 9, 5, 0, 0).getTime());
    expect(parseDateTime('11/12/2026', NOW)).toBe(NOW);
    expect(parseDateTime('25:00 11/12/2026', NOW)).toBeNull();
    expect(parseDateTime('10:00 31/02/2026', NOW)).toBeNull();
    expect(parseDateTime('abc', NOW)).toBeNull();
  });

  it('ledger: thêm/đổi tên/xóa heo đất, thêm/xóa/hoàn tác log bỏ tiền và bỏ dữ liệu hỏng', () => {
    let book = addBank(emptyBook, bank('b1', 'Heo 1', 100000));
    book = addDeposit(book, deposit('d1', 'b1', 50000, NOW - 1000, 'Tiền lẻ'));
    book = addDeposit(book, deposit('d2', 'b1', 200000, NOW, 'Thưởng'));
    expect(depositsOf(book, 'b1').map((d) => d.id)).toEqual(['d2', 'd1']);
    expect(depositsTotal(depositsOf(book, 'b1'))).toBe(250000);
    expect(bankSummaries(book)[0]?.balance).toBe(350000);

    book = renameBank(book, 'b1', 'Heo Tết');
    expect(book.banks[0]?.name).toBe('Heo Tết');

    const removed = removeDeposit(book, 'd1');
    expect(removed.deposits).toHaveLength(1);
    const restored = restoreDeposit(removed, book.deposits[0]!, 0);
    expect(restored.deposits).toHaveLength(2);

    const parsed = readBook({
      banks: [
        { id: 'b1', name: 'Heo 1', initialAmount: 100000, createdAt: NOW },
        { id: 'bad', name: '', initialAmount: -1, createdAt: NOW },
      ],
      deposits: [
        { id: 'd1', bankId: 'b1', amount: 50000, note: 'ok', at: NOW },
        { id: 'd2', bankId: 'bad', amount: 50000, note: 'orphan', at: NOW },
      ],
    });
    expect(parsed.banks).toHaveLength(1);
    expect(parsed.deposits).toHaveLength(1);

    const afterDeleteBank = removeBank(book, 'b1');
    expect(afterDeleteBank.banks).toHaveLength(0);
    expect(afterDeleteBank.deposits).toHaveLength(0);
  });
});
