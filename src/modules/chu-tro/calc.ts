// Hàm tính của Chủ trọ (US-17): phiếu thu một phòng và tổng tháng. Hàm thuần, mọi tham số qua đối số.

export type MeterReading = { old: number; new: number };

export type WaterCharge =
  | { mode: 'person'; people: number; perPerson: number }
  | { mode: 'cubic'; reading: MeterReading; rate: number };

export type RoomBillInput = {
  rent: number;
  electric: MeterReading;
  /** Đơn giá điện mỗi kWh, đồng. */
  electricRate: number;
  water: WaterCharge;
  /** Các khoản cố định mỗi tháng (rác, internet...), đồng. */
  fixedFees: readonly number[];
};

export type RoomBill =
  | { status: 'ok'; rent: number; electricUsed: number; electric: number; waterUsed: number | null; water: number; fixed: number; total: number }
  /** Chỉ số mới nhỏ hơn chỉ số cũ (AC 2): có thể đã thay công tơ. */
  | { status: 'meterDecreased'; meter: 'electric' | 'water' };

/** Số tiêu thụ giữa hai lần chốt; `null` khi chỉ số mới nhỏ hơn chỉ số cũ. */
export function meterUsage(reading: MeterReading): number | null {
  return reading.new < reading.old ? null : reading.new - reading.old;
}

/** Phiếu thu một phòng trong tháng (AC 1). Tiền là số nguyên đồng; số đầu vào đã là số nguyên. */
export function roomBill(input: RoomBillInput): RoomBill {
  const electricUsed = meterUsage(input.electric);
  if (electricUsed === null) return { status: 'meterDecreased', meter: 'electric' };
  let waterUsed: number | null = null;
  let water: number;
  if (input.water.mode === 'cubic') {
    waterUsed = meterUsage(input.water.reading);
    if (waterUsed === null) return { status: 'meterDecreased', meter: 'water' };
    water = waterUsed * input.water.rate;
  } else {
    water = input.water.people * input.water.perPerson;
  }
  const electric = electricUsed * input.electricRate;
  const fixed = input.fixedFees.reduce((sum, fee) => sum + fee, 0);
  return { status: 'ok', rent: input.rent, electricUsed, electric, waterUsed, water, fixed, total: input.rent + electric + water + fixed };
}

export type MonthSummary = {
  paidCount: number;
  paidTotal: number;
  /** Phòng chưa thu, kể cả phòng chưa nhập chỉ số. */
  unpaidCount: number;
  /** Tổng tiền của phòng chưa thu đã có phiếu; phòng chưa nhập chưa có số tiền. */
  unpaidTotal: number;
  /** Số phòng chưa nhập chỉ số trong nhóm chưa thu. */
  notEntered: number;
};

/** Tổng tháng (AC 5). Phòng bỏ qua trong tháng không nằm trong danh sách truyền vào. `total: null`: chưa có phiếu. */
export function monthSummary(rooms: readonly { paid: boolean; total: number | null }[]): MonthSummary {
  const summary: MonthSummary = { paidCount: 0, paidTotal: 0, unpaidCount: 0, unpaidTotal: 0, notEntered: 0 };
  for (const room of rooms) {
    if (room.paid) {
      summary.paidCount += 1;
      summary.paidTotal += room.total ?? 0;
    } else {
      summary.unpaidCount += 1;
      if (room.total === null) summary.notEntered += 1;
      else summary.unpaidTotal += room.total;
    }
  }
  return summary;
}
