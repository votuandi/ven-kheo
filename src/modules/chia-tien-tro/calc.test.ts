import { runVectors } from '@/test/vectors';

import { SHARE_STEP, splitAmount, splitBills, type SplitMethod } from './calc';

/** Vector của US-23: một khoản, một cách chia. Người đứng tên phòng là người đầu danh sách. */
type VectorInput = { total: number; method: SplitMethod; people: { name: string; days: number }[] };

// AC 1: ví dụ tính tay của US-23 trong spec/test-vectors.json.
runVectors<VectorInput>('US-23_chia_tien_tro', (input) => {
  const result = splitBills({
    bills: [{ amount: input.total, method: input.method }],
    people: input.people.map((person) => ({ days: person.days, weight: 1 })),
    holderIndex: 0,
  });
  return { shares: result?.totals };
});

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

describe('splitAmount', () => {
  it('AC 1: 5.000.000 đ theo 30, 30, 15 ngày ở', () => {
    expect(splitAmount(5_000_000, [30, 30, 15], 0)).toEqual([2_000_000, 2_000_000, 1_000_000]);
  });

  it('làm tròn đến 1.000 đ, phần lẻ dồn cho người đứng tên phòng', () => {
    // 1.000.000 / 3 = 333.333,3: hai người kia trả 333.000 đ, người đứng tên trả 334.000 đ.
    expect(splitAmount(1_000_000, [1, 1, 1], 1)).toEqual([333_000, 334_000, 333_000]);
    // Hóa đơn lẻ đến đồng: người đứng tên nhận phần lẻ.
    expect(splitAmount(301_500, [1, 1], 0)).toEqual([150_500, 151_000]);
  });

  it('người đứng tên không bao giờ trả số âm: làm tròn xuống khi làm tròn gần nhất vượt tổng', () => {
    // 1.000 đ chia 3 người không ở ngày nào là người đứng tên: làm tròn gần nhất ra 1.000 đ mỗi người, vượt tổng.
    const shares = splitAmount(1_000, [0, 1, 1], 0);
    expect(shares).toEqual([1_000, 0, 0]);
  });

  it('chia đều khi mọi trọng số bằng nhau, kể cả người ở 0 ngày', () => {
    expect(splitAmount(900_000, [1, 1, 1], 0)).toEqual([300_000, 300_000, 300_000]);
  });

  it('không chia được khi tổng trọng số bằng 0 hoặc không có ai', () => {
    expect(splitAmount(500_000, [0, 0], 0)).toBeNull();
    expect(splitAmount(500_000, [], 0)).toBeNull();
  });

  it('khoản 0 đ: mọi người trả 0', () => {
    expect(splitAmount(0, [3, 1], 0)).toEqual([0, 0]);
  });

  it('AC 2: tổng các phần sau làm tròn luôn bằng đúng tổng hóa đơn, mọi phần là số nguyên không âm', () => {
    // Sinh số giả ngẫu nhiên có hạt cố định để test lặp lại được.
    let seed = 23;
    const next = (max: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % max;
    };
    for (let run = 0; run < 2000; run++) {
      const count = 1 + next(8);
      const weights = Array.from({ length: count }, () => next(32));
      if (sum(weights) === 0) weights[0] = 1;
      const amount = next(20_000_000);
      const holder = next(count);
      const shares = splitAmount(amount, weights, holder);
      expect(shares).not.toBeNull();
      if (!shares) continue;
      expect(sum(shares)).toBe(amount);
      shares.forEach((share, i) => {
        expect(Number.isSafeInteger(share)).toBe(true);
        expect(share).toBeGreaterThanOrEqual(0);
        if (i !== holder) expect(share % SHARE_STEP).toBe(0);
      });
    }
  });
});

describe('splitBills', () => {
  const people = [
    { days: 30, weight: 2 },
    { days: 30, weight: 1 },
    { days: 15, weight: 1 },
  ];

  it('AC 3: mỗi khoản một cách chia, kết quả theo khoản và tổng mỗi người', () => {
    const result = splitBills({
      bills: [
        { amount: 3_500_000, method: 'byDays' },
        { amount: 900_000, method: 'custom' },
        { amount: 300_000, method: 'equal' },
      ],
      people,
      holderIndex: 0,
    });
    expect(result).toEqual({
      bills: [
        { amount: 3_500_000, method: 'byDays', shares: [1_400_000, 1_400_000, 700_000] },
        { amount: 900_000, method: 'custom', shares: [450_000, 225_000, 225_000] },
        { amount: 300_000, method: 'equal', shares: [100_000, 100_000, 100_000] },
      ],
      totals: [1_950_000, 1_725_000, 1_025_000],
      total: 4_700_000,
    });
  });

  it('AC 2: tổng mỗi người cộng lại bằng tổng các khoản', () => {
    const result = splitBills({
      bills: [
        { amount: 1_234_567, method: 'byDays' },
        { amount: 333_333, method: 'equal' },
        { amount: 100_001, method: 'custom' },
      ],
      people,
      holderIndex: 2,
    });
    expect(result).not.toBeNull();
    expect(sum(result?.totals ?? [])).toBe(1_234_567 + 333_333 + 100_001);
    expect(result?.total).toBe(1_234_567 + 333_333 + 100_001);
  });

  it('một khoản không chia được (mọi người 0 ngày) thì cả bảng chưa có kết quả', () => {
    expect(
      splitBills({ bills: [{ amount: 100_000, method: 'byDays' }], people: [{ days: 0, weight: 1 }, { days: 0, weight: 1 }], holderIndex: 0 }),
    ).toBeNull();
  });

  it('khoản 0 đ không cần ai ở: bỏ qua cách chia', () => {
    const result = splitBills({
      bills: [
        { amount: 0, method: 'byDays' },
        { amount: 200_000, method: 'equal' },
      ],
      people: [{ days: 0, weight: 1 }, { days: 0, weight: 1 }],
      holderIndex: 0,
    });
    expect(result?.totals).toEqual([100_000, 100_000]);
  });

  it('không có người ở hoặc người đứng tên không hợp lệ thì chưa có kết quả', () => {
    expect(splitBills({ bills: [{ amount: 100_000, method: 'equal' }], people: [], holderIndex: 0 })).toBeNull();
    expect(splitBills({ bills: [{ amount: 100_000, method: 'equal' }], people, holderIndex: 3 })).toBeNull();
  });
});
