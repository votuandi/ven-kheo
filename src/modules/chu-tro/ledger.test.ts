import { documentTotal } from '@/core/document';

import {
  currentPricing,
  freezePricing,
  monthOf,
  monthStates,
  oldReading,
  readMonths,
  readSetup,
  removeRoomMonths,
  rentDocument,
  roomState,
  shiftMonth,
  summarizeMonth,
  updateRoomMonth,
} from './ledger';
import type { Months, Room, Setup } from './schema';

const ROOM_101: Room = { id: 'r101', name: '101', tenant: 'Anh Nam', rent: 2500000, people: 2, start: { electric: 1100, water: 0 } };
const ROOM_102: Room = { id: 'r102', name: '102', tenant: '', rent: 2000000, people: 1, start: { electric: 500, water: 0 } };
const SETUP: Setup = {
  electricRate: 3800,
  waterMode: 'person',
  waterRate: 100000,
  fixedFees: [{ id: 'f', name: 'Rác và internet', amount: 150000 }],
  rooms: [ROOM_101, ROOM_102],
  reminder: { day: 5, hour: 8 },
};

const enter = (months: Months, key: string, roomId: string, electric: number, water: number | null = null) =>
  updateRoomMonth(months, key, roomId, (prev) => ({ ...prev, reading: { electric, water } }));

describe('chỉ số cũ', () => {
  it('tháng đầu dùng chỉ số lúc thiết lập phòng', () => {
    expect(oldReading(ROOM_101, {}, '2026-10', 'electric')).toBe(1100);
  });

  it('AC3: chỉ số mới tháng này thành chỉ số cũ tháng sau', () => {
    const months = enter({}, '2026-10', 'r101', 1250);
    expect(oldReading(ROOM_101, months, '2026-11', 'electric')).toBe(1250);
    // Tháng sau nữa chưa nhập tháng 11 thì vẫn lấy tháng chốt gần nhất.
    expect(oldReading(ROOM_101, months, '2026-12', 'electric')).toBe(1250);
    const nov = enter(months, '2026-11', 'r101', 1338);
    expect(oldReading(ROOM_101, nov, '2026-12', 'electric')).toBe(1338);
    // Tháng trước không bị ảnh hưởng bởi tháng sau.
    expect(oldReading(ROOM_101, nov, '2026-10', 'electric')).toBe(1100);
  });

  it('AC4: bỏ qua phòng trống một tháng không mất chỉ số, tháng sau tính tiếp từ chỉ số trước đó', () => {
    let months = enter({}, '2026-09', 'r101', 1200);
    months = updateRoomMonth(months, '2026-10', 'r101', (prev) => ({ ...prev, skipped: true }));
    expect(roomState(SETUP, months, '2026-10', ROOM_101).status).toBe('skipped');
    expect(oldReading(ROOM_101, months, '2026-11', 'electric')).toBe(1200);
    // Chỉ số lỡ nhập trong tháng bỏ qua vẫn được giữ, mở lại phòng thì có lại.
    months = enter(months, '2026-10', 'r101', 1250);
    expect(oldReading(ROOM_101, months, '2026-11', 'electric')).toBe(1200);
    months = updateRoomMonth(months, '2026-10', 'r101', (prev) => ({ ...prev, skipped: false }));
    expect(roomState(SETUP, months, '2026-10', ROOM_101).entry.reading.electric).toBe(1250);
    expect(oldReading(ROOM_101, months, '2026-11', 'electric')).toBe(1250);
  });

  it('AC2: thay công tơ thì tháng này tính từ số đầu công tơ mới, tháng sau tính tiếp công tơ mới', () => {
    let months = enter({}, '2026-10', 'r101', 1250);
    months = enter(months, '2026-11', 'r101', 30);
    expect(roomState(SETUP, months, '2026-11', ROOM_101)).toMatchObject({ status: 'error', bill: { status: 'meterDecreased', meter: 'electric' } });
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => ({ ...prev, restart: { ...prev.restart, electric: 0 } }));
    expect(roomState(SETUP, months, '2026-11', ROOM_101)).toMatchObject({ status: 'entered', bill: { electricUsed: 30, electric: 114000 } });
    expect(oldReading(ROOM_101, months, '2026-12', 'electric')).toBe(30);
  });
});

describe('phiếu tháng', () => {
  it('AC1: phòng 101 tháng 11 ra 3.184.400 đ', () => {
    const months = enter(enter({}, '2026-10', 'r101', 1250), '2026-11', 'r101', 1338);
    expect(roomState(SETUP, months, '2026-11', ROOM_101)).toMatchObject({ status: 'entered', old: { electric: 1250 }, bill: { total: 3184400 } });
  });

  it('nước theo khối cần nhập cả chỉ số nước', () => {
    const cubic: Setup = { ...SETUP, waterMode: 'cubic', waterRate: 15000 };
    const months = enter({}, '2026-11', 'r101', 1338);
    expect(roomState(cubic, months, '2026-11', ROOM_101).status).toBe('pending');
    const both = enter({}, '2026-11', 'r101', 1338, 12);
    expect(roomState(cubic, both, '2026-11', ROOM_101).bill).toMatchObject({ waterUsed: 12, water: 180000 });
  });

  it('trạng thái theo thứ tự: chưa nhập, đã nhập, đã gửi, đã thu', () => {
    let months = enter({}, '2026-11', 'r101', 1338);
    expect(roomState(SETUP, {}, '2026-11', ROOM_101).status).toBe('pending');
    expect(roomState(SETUP, months, '2026-11', ROOM_101).status).toBe('entered');
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => ({ ...prev, sentAt: 1 }));
    expect(roomState(SETUP, months, '2026-11', ROOM_101).status).toBe('sent');
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => ({ ...prev, paidAt: 2 }));
    expect(roomState(SETUP, months, '2026-11', ROOM_101).status).toBe('paid');
  });

  it('AC5: tổng tháng tách đã thu và chưa thu, bỏ phòng trống', () => {
    const room103: Room = { ...ROOM_102, id: 'r103', name: '103' };
    const setup = { ...SETUP, rooms: [ROOM_101, ROOM_102, room103] };
    let months = enter({}, '2026-11', 'r101', 1188); // 88 kWh từ 1.100: 3.184.400 đ
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => ({ ...prev, paidAt: 5 }));
    months = enter(months, '2026-11', 'r102', 600); // 100 kWh: 2.000.000 + 380.000 + 100.000 + 150.000
    months = updateRoomMonth(months, '2026-11', 'r103', (prev) => ({ ...prev, skipped: true }));
    expect(summarizeMonth(monthStates(setup, months, '2026-11'))).toEqual({
      paidCount: 1,
      paidTotal: 3184400,
      unpaidCount: 1,
      unpaidTotal: 2630000,
      notEntered: 0,
    });
  });

  it('phiếu PDF có đủ khoản và tổng đúng bằng phiếu tính', () => {
    const months = enter(enter({}, '2026-10', 'r101', 1250), '2026-11', 'r101', 1338);
    const state = roomState(SETUP, months, '2026-11', ROOM_101);
    const doc = rentDocument(state, '2026-11', 0);
    expect(doc).toMatchObject({ kind: 'rent', number: '101-112026', customer: 'Anh Nam' });
    expect(doc?.lines.map((line) => line.amount)).toEqual([2500000, 334400, 200000, 150000]);
    expect(doc && documentTotal(doc)).toBe(3184400);
    expect(rentDocument(roomState(SETUP, {}, '2026-11', ROOM_101), '2026-11', 0)).toBeNull();
  });
});

describe('chốt giá khi gửi phiếu, thu tiền', () => {
  const paidNovember = () => {
    const months = enter(enter({}, '2026-10', 'r101', 1250), '2026-11', 'r101', 1338);
    return updateRoomMonth(months, '2026-11', 'r101', (prev) =>
      freezePricing({ ...prev, paidAt: 5 }, currentPricing(SETUP, months, '2026-11', ROOM_101)),
    );
  };

  it('AC5: sửa giá điện, giá thuê, cách tính nước, khoản cố định sau khi đã thu thì phiếu và tổng tháng cũ không đổi', () => {
    const months = paidNovember();
    const before = summarizeMonth(monthStates(SETUP, months, '2026-11'));
    expect(before.paidTotal).toBe(3184400);
    const changed: Setup = {
      ...SETUP,
      electricRate: 4000,
      waterMode: 'cubic',
      waterRate: 20000,
      fixedFees: [],
      rooms: [{ ...ROOM_101, rent: 3000000, people: 3 }, ROOM_102],
    };
    expect(summarizeMonth(monthStates(changed, months, '2026-11'))).toEqual(before);
    const state = roomState(changed, months, '2026-11', changed.rooms[0]!);
    expect(state.bill).toMatchObject({ total: 3184400, waterUsed: null });
    expect(rentDocument(state, '2026-11', 0)?.lines.map((line) => line.amount)).toEqual([2500000, 334400, 200000, 150000]);
    // Tháng chưa chốt tính theo giá mới.
    const dec = enter(months, '2026-12', 'r101', 1438, 10);
    expect(roomState(changed, dec, '2026-12', changed.rooms[0]!).bill).toMatchObject({ electric: 400000, water: 200000, total: 3600000 });
  });

  it('đã chốt thì không chốt lại; sửa chỉ số tháng trước không đổi phiếu đã thu', () => {
    let months = paidNovember();
    const frozen = months['2026-11']?.r101?.pricing;
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => freezePricing(prev, { ...frozen!, rent: 1 }));
    expect(months['2026-11']?.r101?.pricing).toEqual(frozen);
    months = enter(months, '2026-10', 'r101', 1300);
    expect(roomState(SETUP, months, '2026-11', ROOM_101).bill).toMatchObject({ total: 3184400 });
  });

  it('thay công tơ sau khi đã chốt vẫn tính từ số đầu công tơ mới', () => {
    let months = paidNovember();
    months = updateRoomMonth(months, '2026-11', 'r101', (prev) => ({ ...prev, reading: { ...prev.reading, electric: 20 }, restart: { ...prev.restart, electric: 0 } }));
    expect(roomState(SETUP, months, '2026-11', ROOM_101).bill).toMatchObject({ electricUsed: 20 });
  });

  it('giá đã chốt được lưu và đọc lại nguyên vẹn', () => {
    const months = paidNovember();
    expect(readMonths(JSON.parse(JSON.stringify(months)))).toEqual(months);
  });
});

describe('xóa phòng', () => {
  it('xóa số liệu các tháng của phòng, giữ phòng khác', () => {
    const months = enter(enter(enter({}, '2026-10', 'r101', 1250), '2026-11', 'r101', 1338), '2026-11', 'r102', 600);
    expect(removeRoomMonths(months, 'r101')).toEqual({ '2026-11': { r102: months['2026-11']?.r102 } });
  });
});

describe('đọc dữ liệu đã lưu', () => {
  it('dữ liệu hỏng thì về mặc định, không làm hỏng màn', () => {
    expect(readSetup('x').rooms).toEqual([]);
    const setup = readSetup({ electricRate: -5, waterMode: 'cubic', rooms: [{ id: 'a', name: '' }, { id: 'b', name: '201', rent: 1 }], reminder: { day: 31, hour: 8 } });
    expect(setup).toMatchObject({ electricRate: 0, waterMode: 'cubic', rooms: [{ id: 'b', name: '201', rent: 1 }], reminder: null });
    expect(readMonths({ bad: {}, '2026-11': { r: { reading: { electric: 'x' }, skipped: true } } })).toEqual({
      '2026-11': { r: { reading: { electric: null, water: null }, restart: { electric: null, water: null }, skipped: true, sentAt: null, paidAt: null, pricing: null } },
    });
  });

  it('tháng theo giờ máy và chuyển tháng qua năm', () => {
    expect(monthOf(new Date(2026, 10, 30, 23).getTime())).toBe('2026-11');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});
