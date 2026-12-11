import { runVectors } from '@/test/vectors';

import { calcGrossToNet, calcNetToGross, type SalaryParams } from './calc';

/** Đầu vào vector US-21: các mức đóng gộp thành một tỷ lệ, biểu thuế chỉ có bậc một. */
type VectorInput = { gross: number; dependants: number; insuranceRate: number; personalDeduction: number; firstBracketRate: number };

// AC 1: ví dụ tính tay của US-21 trong spec/test-vectors.json. Tham số là giả định minh họa (`assumption: true`).
runVectors<VectorInput>('US-21_gross_net', ({ gross, dependants, insuranceRate, personalDeduction, firstBracketRate }) =>
  calcGrossToNet({
    gross,
    dependants,
    params: {
      insurance: [{ code: 'all', employeeRate: insuranceRate, employerRate: 0, cap: Number.MAX_SAFE_INTEGER }],
      personalDeduction,
      dependantDeduction: 0,
      brackets: [{ upTo: null, rate: firstBracketRate }],
    },
  }),
);

/** Bộ tham số cố định cho test, cùng số với bản đóng gói (minh họa, chưa đối chiếu văn bản hiện hành). */
const PARAMS: SalaryParams = {
  insurance: [
    { code: 'social', employeeRate: 0.08, employerRate: 0.175, cap: 46800000 },
    { code: 'health', employeeRate: 0.015, employerRate: 0.03, cap: 46800000 },
    { code: 'unemployment', employeeRate: 0.01, employerRate: 0.01, cap: 99200000 },
  ],
  personalDeduction: 15500000,
  dependantDeduction: 6200000,
  brackets: [
    { upTo: 10000000, rate: 0.05 },
    { upTo: 30000000, rate: 0.1 },
    { upTo: 60000000, rate: 0.2 },
    { upTo: 100000000, rate: 0.3 },
    { upTo: null, rate: 0.35 },
  ],
};

describe('calcGrossToNet: từng dòng khấu trừ', () => {
  it('gross 20.000.000 đ, không người phụ thuộc: bảo hiểm 2.100.000 đ, thuế 120.000 đ, nhận 17.780.000 đ (AC 1)', () => {
    expect(calcGrossToNet({ gross: 20000000, dependants: 0, params: PARAMS })).toMatchObject({
      insurance: 2100000,
      insuranceRate: 0.105,
      insuranceCapped: false,
      incomeBeforeTax: 17900000,
      personalDeduction: 15500000,
      dependantDeduction: 0,
      taxableIncome: 2400000,
      tax: 120000,
      bracket: 1,
      bracketRate: 0.05,
      net: 17780000,
      employerInsurance: 4300000,
      employerCost: 24300000,
    });
  });

  it('thêm một người phụ thuộc thì thuế về 0 (hành trình người dùng)', () => {
    const result = calcGrossToNet({ gross: 20000000, dependants: 1, params: PARAMS });
    expect(result).toMatchObject({ dependantDeduction: 6200000, taxableIncome: 0, tax: 0, bracket: 0, net: 17900000 });
  });

  // AC 5: ít nhất 8 mức lương, đi qua mọi bậc thuế. Số tính tay theo bộ tham số PARAMS.
  it.each([
    // gross, người phụ thuộc, bảo hiểm, thu nhập tính thuế, thuế, bậc, lương nhận
    [8000000, 0, 840000, 0, 0, 0, 7160000],
    [10000000, 0, 1050000, 0, 0, 0, 8950000],
    [20000000, 0, 2100000, 2400000, 120000, 1, 17780000],
    [30000000, 0, 3150000, 11350000, 635000, 2, 26215000],
    [40000000, 2, 4200000, 7900000, 395000, 1, 35405000],
    [50000000, 0, 4946000, 29554000, 2455400, 2, 42598600],
    [70000000, 0, 5146000, 49354000, 6370800, 3, 58483200],
    [100000000, 0, 5438000, 79062000, 14218600, 4, 80343400],
    [150000000, 0, 5438000, 129062000, 30671700, 5, 113890300],
    [150000000, 3, 5438000, 110462000, 24161700, 5, 120400300],
  ])('gross %d đ, %d người phụ thuộc', (gross, dependants, insurance, taxableIncome, tax, bracket, net) => {
    const result = calcGrossToNet({ gross, dependants, params: PARAMS });
    expect(result).toMatchObject({ insurance, taxableIncome, tax, bracket, net });
    expect(result.gross - result.insurance - result.tax).toBe(result.net);
  });

  it('các bậc thuế trong bảng đều được đi qua', () => {
    const grosses = [20000000, 30000000, 70000000, 100000000, 150000000];
    expect(grosses.map((gross) => calcGrossToNet({ gross, dependants: 0, params: PARAMS }).bracket)).toEqual([1, 2, 3, 4, 5]);
  });

  it('vượt mức trần thì bảo hiểm dừng ở mức trần (AC 3)', () => {
    const atCap = calcGrossToNet({ gross: 46800000, dependants: 0, params: PARAMS });
    expect(atCap.insuranceCapped).toBe(false);
    const above = calcGrossToNet({ gross: 60000000, dependants: 0, params: PARAMS });
    // BHXH, BHYT dừng ở 46.800.000 đ; BHTN chưa chạm trần 99.200.000 đ.
    expect(above.insurance).toBe(3744000 + 702000 + 600000);
    expect(above.insuranceCapped).toBe(true);
    const far = calcGrossToNet({ gross: 300000000, dependants: 0, params: PARAMS });
    const farther = calcGrossToNet({ gross: 500000000, dependants: 0, params: PARAMS });
    expect(far.insurance).toBe(3744000 + 702000 + 992000);
    expect(farther.insurance).toBe(far.insurance);
    expect(farther.employerInsurance).toBe(far.employerInsurance);
  });

  it('lương 0 đ cho mọi dòng bằng 0', () => {
    expect(calcGrossToNet({ gross: 0, dependants: 2, params: PARAMS })).toMatchObject({ insurance: 0, taxableIncome: 0, tax: 0, net: 0, employerCost: 0 });
  });

  it('mọi dòng tiền là số nguyên đồng', () => {
    for (const gross of [12345678, 33333333, 77777777, 123456789]) {
      const result = calcGrossToNet({ gross, dependants: 1, params: PARAMS });
      for (const value of [result.insurance, result.taxableIncome, result.tax, result.net, result.employerInsurance, result.employerCost]) {
        expect(Number.isSafeInteger(value)).toBe(true);
      }
    }
  });

  it('lương nhận không giảm khi gross tăng', () => {
    let previous = -1;
    for (let gross = 0; gross <= 200000000; gross += 1250000) {
      const { net } = calcGrossToNet({ gross, dependants: 0, params: PARAMS });
      expect(net).toBeGreaterThanOrEqual(previous);
      previous = net;
    }
  });

  it('từ chối số không hợp lệ', () => {
    expect(() => calcGrossToNet({ gross: -1, dependants: 0, params: PARAMS })).toThrow(RangeError);
    expect(() => calcGrossToNet({ gross: 1.5, dependants: 0, params: PARAMS })).toThrow(RangeError);
    expect(() => calcGrossToNet({ gross: 1000, dependants: -1, params: PARAMS })).toThrow(RangeError);
  });
});

describe('calcNetToGross: tính ngược (AC 2)', () => {
  it('net 17.780.000 đ ra gross 20.000.000 đ', () => {
    const result = calcNetToGross({ net: 17780000, dependants: 0, params: PARAMS });
    expect(result.gross).toBe(20000000);
    expect(result.net).toBe(17780000);
  });

  it('net 0 đ ra gross 0 đ', () => {
    expect(calcNetToGross({ net: 0, dependants: 0, params: PARAMS }).gross).toBe(0);
  });

  it('tính net ra gross rồi tính xuôi lại sai lệch không quá 1.000 đ, ở mọi bậc thuế và cả khi chạm trần', () => {
    const nets = [5000000, 9000000, 15000000, 17780000, 25000000, 33333333, 45000000, 60000000, 80000000, 99999999, 150000000, 400000000];
    for (const dependants of [0, 1, 3]) {
      for (const net of nets) {
        const back = calcNetToGross({ net, dependants, params: PARAMS });
        const forward = calcGrossToNet({ gross: back.gross, dependants, params: PARAMS });
        expect(forward.net).toBe(back.net);
        expect(Math.abs(forward.net - net)).toBeLessThanOrEqual(1000);
        expect(forward.net).toBeGreaterThanOrEqual(net);
      }
    }
  });

  it('gross tìm được là mức nhỏ nhất cho đủ số net', () => {
    for (const net of [17780000, 42598600, 113890300]) {
      const { gross } = calcNetToGross({ net, dependants: 0, params: PARAMS });
      expect(calcGrossToNet({ gross: gross - 1, dependants: 0, params: PARAMS }).net).toBeLessThan(net);
    }
  });
});
