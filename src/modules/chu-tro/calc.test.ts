import { runVectors } from '@/test/vectors';

import { meterUsage, monthSummary, roomBill, type RoomBillInput } from './calc';

/** Vector của US-17: nước tính theo người, các khoản cố định gộp một số. */
type VectorInput = {
  rent: number;
  electricOld: number;
  electricNew: number;
  electricRate: number;
  people: number;
  waterPerPerson: number;
  fixedFees: number;
};

const fromVector = (v: VectorInput): RoomBillInput => ({
  rent: v.rent,
  electric: { old: v.electricOld, new: v.electricNew },
  electricRate: v.electricRate,
  water: { mode: 'person', people: v.people, perPerson: v.waterPerPerson },
  fixedFees: [v.fixedFees],
});

// AC 1: ví dụ tính tay của US-17 trong spec/test-vectors.json.
runVectors<VectorInput>('US-17_chu_tro', (input) => roomBill(fromVector(input)));

/** Bộ sinh số giả ngẫu nhiên có hạt cố định, để test bất biến lặp lại được. */
function seeded(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state % (max + 1);
  };
}

const ROOM_101 = fromVector({ rent: 2500000, electricOld: 1250, electricNew: 1338, electricRate: 3800, people: 2, waterPerPerson: 100000, fixedFees: 150000 });

describe('roomBill', () => {
  it('nước theo khối: số khối × đơn giá', () => {
    const bill = roomBill({ ...ROOM_101, water: { mode: 'cubic', reading: { old: 40, new: 52 }, rate: 15000 } });
    expect(bill).toMatchObject({ status: 'ok', waterUsed: 12, water: 180000, total: 2500000 + 334400 + 180000 + 150000 });
  });

  it('cộng nhiều khoản cố định', () => {
    expect(roomBill({ ...ROOM_101, fixedFees: [50000, 100000] })).toMatchObject({ fixed: 150000, total: 3184400 });
  });

  it('AC2: chỉ số điện mới nhỏ hơn chỉ số cũ thì báo lỗi, không ra phiếu', () => {
    expect(roomBill({ ...ROOM_101, electric: { old: 1250, new: 30 } })).toEqual({ status: 'meterDecreased', meter: 'electric' });
  });

  it('AC2: chỉ số nước mới nhỏ hơn chỉ số cũ thì báo lỗi', () => {
    const water = { mode: 'cubic', reading: { old: 52, new: 3 }, rate: 15000 } as const;
    expect(roomBill({ ...ROOM_101, water })).toEqual({ status: 'meterDecreased', meter: 'water' });
  });

  it('chỉ số không đổi thì tiền điện 0', () => {
    expect(roomBill({ ...ROOM_101, electric: { old: 1250, new: 1250 } })).toMatchObject({ electricUsed: 0, electric: 0 });
  });

  it('bất biến: tổng đúng bằng tiền phòng + điện + nước + phí cố định, mỗi phần là số nguyên đồng', () => {
    const rand = seeded(17);
    for (let i = 0; i < 500; i++) {
      const old = rand(99_999);
      const used = rand(2_000);
      const fees = Array.from({ length: rand(4) }, () => rand(500_000));
      const bill = roomBill({
        rent: rand(20_000_000),
        electric: { old, new: old + used },
        electricRate: rand(10_000),
        water: { mode: 'person', people: rand(10), perPerson: rand(500_000) },
        fixedFees: fees,
      });
      if (bill.status !== 'ok') throw new Error('phiếu phải hợp lệ');
      expect(bill.electricUsed).toBe(used);
      expect(bill.total).toBe(bill.rent + bill.electric + bill.water + bill.fixed);
      expect([bill.electric, bill.water, bill.fixed, bill.total].every(Number.isSafeInteger)).toBe(true);
    }
  });
});

describe('meterUsage', () => {
  it('trả số tiêu thụ, hoặc null khi chỉ số giảm', () => {
    expect(meterUsage({ old: 1250, new: 1338 })).toBe(88);
    expect(meterUsage({ old: 1250, new: 1249 })).toBeNull();
  });
});

describe('monthSummary', () => {
  it('AC5: đếm phòng đã thu, chưa thu và cộng tiền từng nhóm', () => {
    const summary = monthSummary([
      { paid: true, total: 3184400 },
      { paid: true, total: 2800000 },
      { paid: false, total: 3000000 },
      { paid: false, total: null },
    ]);
    expect(summary).toEqual({ paidCount: 2, paidTotal: 5984400, unpaidCount: 2, unpaidTotal: 3000000, notEntered: 1 });
  });

  it('bất biến: hai nhóm cộng lại đủ số phòng và đủ tổng tiền', () => {
    const rand = seeded(5);
    for (let i = 0; i < 200; i++) {
      const rooms = Array.from({ length: rand(20) }, () => ({ paid: rand(1) === 1, total: rand(3) === 0 ? null : rand(50_000_000) }));
      const s = monthSummary(rooms);
      expect(s.paidCount + s.unpaidCount).toBe(rooms.length);
      expect(s.paidTotal + s.unpaidTotal).toBe(rooms.reduce((acc, room) => acc + (room.total ?? 0), 0));
    }
  });
});
