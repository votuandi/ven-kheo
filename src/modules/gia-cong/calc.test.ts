import { runVectors } from '@/test/vectors';

import { calcGiaCong, PROJECT_PRICE_STEP, type GiaCongInput } from './calc';

// AC 1: ví dụ tính tay của US-18 trong spec/test-vectors.json.
runVectors<GiaCongInput>('US-18_gia_cong', calcGiaCong);

const BASE: GiaCongInput = { targetIncome: 20000000, fixedCosts: 3000000, workDays: 20, billableHoursPerDay: 5, projectHours: 30, contingency: 0.2 };

describe('calcGiaCong: giá mỗi giờ (AC 1, AC 2)', () => {
  it('giá giờ = (thu nhập + chi phí) ÷ giờ tính tiền trong tháng, làm tròn đến 1 đ', () => {
    const result = calcGiaCong({ ...BASE, targetIncome: 10000000, fixedCosts: 0, workDays: 22, billableHoursPerDay: 6 });
    expect(result.billableHours).toBe(132);
    expect(result.hourlyRate).toBe(75758);
  });

  it('giờ tính tiền mỗi ngày có phần lẻ', () => {
    const result = calcGiaCong({ ...BASE, billableHoursPerDay: 4.5 });
    expect(result.billableHours).toBe(90);
    expect(result.hourlyRate).toBe(255556);
  });

  it.each([
    ['giờ mỗi ngày bằng 0', { billableHoursPerDay: 0 }],
    ['số ngày làm bằng 0', { workDays: 0 }],
  ])('%s thì không chia cho 0: giờ tính tiền bằng 0, chưa có giá (AC 2)', (_, change) => {
    const result = calcGiaCong({ ...BASE, ...change });
    expect(result.billableHours).toBe(0);
    expect(result.hoursInvalid).toBe(true);
    expect(result.hourlyRate).toBeNull();
    expect(result.projectBase).toBeNull();
    expect(result.projectPrice).toBeNull();
  });
});

describe('calcGiaCong: ước tính dự án (AC 3)', () => {
  it('có số trước khi làm tròn và giá làm tròn đến 10.000 đ gần nhất', () => {
    // 23.000.000 ÷ 100 = 230.000 đ/giờ; 33 giờ = 7.590.000 đ; dự phòng 15% = 1.138.500 đ.
    const result = calcGiaCong({ ...BASE, projectHours: 33, contingency: 0.15 });
    expect(result.projectBase).toBe(7590000);
    expect(result.projectExact).toBe(8728500);
    expect(result.projectPrice).toBe(8730000);
  });

  it('nửa bước làm tròn lên', () => {
    // 1 giờ × 105.000 đ, không dự phòng: 105.000 đ → 110.000 đ.
    const result = calcGiaCong({ targetIncome: 10500000, fixedCosts: 0, workDays: 20, billableHoursPerDay: 5, projectHours: 1, contingency: 0 });
    expect(result.projectExact).toBe(105000);
    expect(result.projectPrice).toBe(110000);
  });

  it('chưa nhập số giờ dự án thì chưa có ước tính dự án', () => {
    const { projectHours: _omit, ...rest } = BASE;
    const result = calcGiaCong(rest);
    expect(result.hourlyRate).toBe(230000);
    expect(result.projectBase).toBeNull();
    expect(result.projectExact).toBeNull();
    expect(result.projectPrice).toBeNull();
  });

  it('bất biến: giá dự án cách số chưa làm tròn không quá nửa bước, là bội 10.000 đ, không thấp hơn giá chưa dự phòng quá nửa bước', () => {
    // Lưới số liệu nhiều cỡ: thu nhập, chi phí, ngày, giờ, giờ dự án, dự phòng.
    for (const targetIncome of [0, 7_777_777, 20_000_000, 150_000_001])
      for (const fixedCosts of [0, 333_333, 3_000_000])
        for (const workDays of [1, 13, 22, 31])
          for (const billableHoursPerDay of [0.5, 3, 4.5, 7])
            for (const projectHours of [0.25, 1, 17, 30, 1999])
              for (const contingency of [0, 0.07, 0.2, 0.333, 1]) {
                const result = calcGiaCong({ targetIncome, fixedCosts, workDays, billableHoursPerDay, projectHours, contingency });
                const { projectPrice, projectExact, projectBase } = result;
                if (projectPrice === null || projectExact === null || projectBase === null) throw new Error('thiếu giá dự án');
                expect(projectPrice % PROJECT_PRICE_STEP).toBe(0);
                expect(Math.abs(projectPrice - projectExact)).toBeLessThanOrEqual(PROJECT_PRICE_STEP / 2);
                expect(projectExact).toBeGreaterThanOrEqual(projectBase);
                expect(Number.isSafeInteger(projectExact)).toBe(true);
              }
  });
});
