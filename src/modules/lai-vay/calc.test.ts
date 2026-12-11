import { runVectors } from '@/test/vectors';

import { calcLoan, solveMonthlyRate, MAX_MONTHS, type LoanInput, type LoanResult } from './calc';

type VectorInput = { principal: number; months: number; flatMonthlyRate: number; fees: number };

function ok(input: LoanInput): LoanResult {
  const result = calcLoan(input);
  if (!result.ok) throw new Error(`Không tính được: ${result.error}`);
  return result;
}

// AC 1 và AC 3: ví dụ tính tay của US-24 trong spec/test-vectors.json.
runVectors<VectorInput>('US-24_lai_vay', ({ principal, months, flatMonthlyRate, fees }) =>
  calcLoan({ kind: 'flat', principal, months, monthlyRate: flatMonthlyRate, fees }),
);

describe('calcLoan: lãi phẳng', () => {
  it('AC 1: 12 triệu, 12 tháng, 1,5% mỗi tháng', () => {
    const r = ok({ kind: 'flat', principal: 12000000, months: 12, monthlyRate: 0.015, fees: 0 });
    expect(r.schedule).toHaveLength(12);
    expect(r.schedule.every((p) => p.payment === 1180000 && p.interest === 180000)).toBe(true);
    expect(r.schedule.at(-1)?.balance).toBe(0);
    expect(r.quotedAnnualRate).toBeCloseTo(0.18, 10);
  });

  it('tiền trả không chia hết thì dồn phần lẻ vào các tháng đầu, tổng vẫn khớp', () => {
    const r = ok({ kind: 'flat', principal: 10000000, months: 7, monthlyRate: 0.0123, fees: 0 });
    const total = r.schedule.reduce((s, p) => s + p.payment, 0);
    expect(total).toBe(r.totalPaid);
    expect(r.totalPaid).toBe(10000000 + r.totalInterest);
    expect(r.totalInterest).toBe(861000);
    expect(r.monthlyPayment - r.lastPayment).toBeLessThanOrEqual(1);
  });
});

describe('calcLoan: dư nợ giảm dần', () => {
  it('lãi thực bằng đúng lãi được báo khi không có phí', () => {
    const r = ok({ kind: 'reducing', principal: 12000000, months: 12, monthlyRate: 0.015, fees: 0 });
    expect(r.schedule[0]).toEqual({ month: 1, payment: 1180000, principal: 1000000, interest: 180000, balance: 11000000 });
    expect(r.schedule.at(-1)).toEqual({ month: 12, payment: 1015000, principal: 1000000, interest: 15000, balance: 0 });
    expect(r.totalInterest).toBe(1170000);
    expect(r.effectiveMonthlyPercent).toBe(1.5);
    expect(r.effectiveAnnualPercent).toBe(19.6);
  });
});

describe('calcLoan: biết tiền trả mỗi kỳ', () => {
  it('cùng tiền trả với lãi phẳng thì cùng lãi thực', () => {
    const r = ok({ kind: 'payment', principal: 12000000, months: 12, payment: 1180000, fees: 0 });
    expect(r.totalInterest).toBe(2160000);
    expect(r.effectiveMonthlyPercent).toBe(2.64);
    expect(r.effectiveAnnualPercent).toBe(36.8);
    expect(r.quotedAnnualRate).toBeNull();
  });
});

describe('calcLoan: phí hồ sơ, bảo hiểm (AC 2)', () => {
  it('cộng phí thì lãi thực tăng, vẫn giữ con số trước phí', () => {
    const r = ok({ kind: 'flat', principal: 12000000, months: 12, monthlyRate: 0.015, fees: 600000 });
    expect(r.beforeFees.effectiveMonthlyPercent).toBe(2.64);
    expect(r.beforeFees.effectiveAnnualPercent).toBe(36.8);
    expect(r.effectiveMonthlyRate).toBeGreaterThan(r.beforeFees.effectiveMonthlyRate);
    expect(r.effectiveMonthlyPercent).toBe(3.5);
    expect(r.totalCost).toBe(2760000);
    // Tiền trả mỗi tháng không đổi: phí trả một lần lúc nhận tiền.
    expect(r.monthlyPayment).toBe(1180000);
  });

  it('phí càng lớn, lãi thực càng cao', () => {
    const rates = [0, 100000, 500000, 1000000].map((fees) => ok({ kind: 'reducing', principal: 20000000, months: 24, monthlyRate: 0.01, fees }).effectiveMonthlyRate);
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1] ?? Infinity);
  });
});

describe('calcLoan: lãi 0% (AC 3)', () => {
  it.each(['flat', 'reducing'] as const)('%s 0%, không phí: lãi thực đúng 0%', (kind) => {
    const r = ok({ kind, principal: 12000000, months: 12, monthlyRate: 0, fees: 0 });
    expect(r.effectiveMonthlyRate).toBe(0);
    expect(r.effectiveAnnualPercent).toBe(0);
    expect(r.totalInterest).toBe(0);
  });

  it('trả góp 0% nhưng có phí thì lãi thực lớn hơn 0', () => {
    const r = ok({ kind: 'flat', principal: 12000000, months: 12, monthlyRate: 0, fees: 300000 });
    expect(r.beforeFees.effectiveAnnualPercent).toBe(0);
    expect(r.effectiveAnnualPercent).toBeGreaterThan(0);
  });
});

describe('calcLoan: hội tụ và dữ liệu vô lý (AC 4)', () => {
  it('hội tụ với mọi kỳ hạn từ 1 đến 360 tháng, tính xuôi lại khớp số tiền nhận', () => {
    for (let months = 1; months <= MAX_MONTHS; months++) {
      for (const kind of ['flat', 'reducing'] as const) {
        const principal = 500000000;
        const fees = 5000000;
        const r = ok({ kind, principal, months, monthlyRate: 0.012, fees });
        const pv = r.schedule.reduce((s, p) => s + p.payment / (1 + r.effectiveMonthlyRate) ** p.month, 0);
        expect(Math.abs(pv - (principal - fees))).toBeLessThan(0.5);
      }
    }
  });

  it('kỳ hạn 1 tháng: lãi thực bằng (tiền trả ÷ tiền nhận) − 1', () => {
    const r = ok({ kind: 'payment', principal: 1000000, months: 1, payment: 1100000, fees: 0 });
    expect(r.effectiveMonthlyPercent).toBe(10);
  });

  it('lãi rất cao vẫn giải được', () => {
    const r = ok({ kind: 'flat', principal: 1000000, months: 360, monthlyRate: 0.9999, fees: 0 });
    expect(r.effectiveMonthlyRate).toBeGreaterThan(0.9);
  });

  it.each<[string, LoanInput, string]>([
    ['tiền vay 0', { kind: 'flat', principal: 0, months: 12, monthlyRate: 0.01, fees: 0 }, 'principal'],
    ['tiền vay lẻ', { kind: 'flat', principal: 1000.5, months: 12, monthlyRate: 0.01, fees: 0 }, 'principal'],
    ['kỳ hạn 0', { kind: 'flat', principal: 1000000, months: 0, monthlyRate: 0.01, fees: 0 }, 'months'],
    ['kỳ hạn 361', { kind: 'flat', principal: 1000000, months: 361, monthlyRate: 0.01, fees: 0 }, 'months'],
    ['kỳ hạn lẻ', { kind: 'flat', principal: 1000000, months: 1.5, monthlyRate: 0.01, fees: 0 }, 'months'],
    ['lãi âm', { kind: 'reducing', principal: 1000000, months: 12, monthlyRate: -0.01, fees: 0 }, 'rate'],
    ['lãi 100% mỗi tháng', { kind: 'flat', principal: 1000000, months: 12, monthlyRate: 1, fees: 0 }, 'rate'],
    ['tiền vay nhỏ hơn số tháng', { kind: 'flat', principal: 100, months: 360, monthlyRate: 0.01, fees: 0 }, 'principalTooSmall'],
    ['phí âm', { kind: 'flat', principal: 1000000, months: 12, monthlyRate: 0.01, fees: -1 }, 'fees'],
    ['phí bằng tiền vay', { kind: 'flat', principal: 1000000, months: 12, monthlyRate: 0.01, fees: 1000000 }, 'fees'],
    ['tiền trả 0', { kind: 'payment', principal: 1000000, months: 12, payment: 0, fees: 0 }, 'payment'],
    ['tổng trả ít hơn tiền vay', { kind: 'payment', principal: 12000000, months: 12, payment: 900000, fees: 0 }, 'paymentTooLow'],
    ['tiền trả quá lớn so với tiền vay', { kind: 'payment', principal: 1000, months: 1, payment: 1000000000000, fees: 0 }, 'tooHigh'],
  ])('%s: báo lỗi rõ ràng', (_, input, error) => {
    expect(calcLoan(input)).toEqual({ ok: false, error });
  });
});

describe('solveMonthlyRate', () => {
  it('dòng tiền không lãi ra đúng 0', () => {
    expect(solveMonthlyRate(1200, [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100])).toBe(0);
  });

  it('bất biến: chiết khấu dòng tiền bằng lãi tìm được ra lại số tiền nhận', () => {
    const payments = [300000, 250000, 400000, 100000, 500000];
    const rate = solveMonthlyRate(1200000, payments);
    if (rate === null) throw new Error('không hội tụ');
    const pv = payments.reduce((s, p, i) => s + p / (1 + rate) ** (i + 1), 0);
    expect(pv).toBeCloseTo(1200000, 3);
  });
});
