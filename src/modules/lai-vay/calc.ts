// Hàm tính thuần của Lãi vay thật (US-24). Tiền là số nguyên đồng, lãi suất là tỷ lệ thập phân (0.015 = 1,5%).
// Lãi suất thực là tỷ suất hoàn vốn của dòng tiền: số tiền thực nhận (tiền vay trừ phí) ở tháng 0, các kỳ trả ở
// tháng 1..n. Lãi năm = (1 + lãi tháng)^12 − 1.

export const loanKinds = ['flat', 'reducing', 'payment'] as const;
/** `flat`: lãi phẳng trên tiền vay ban đầu. `reducing`: gốc chia đều, lãi trên dư nợ còn lại. `payment`: biết tiền trả mỗi kỳ. */
export type LoanKind = (typeof loanKinds)[number];

/** Kỳ hạn dài nhất giải được (30 năm). */
export const MAX_MONTHS = 360;

/** Lãi tháng lớn nhất phép giải chấp nhận (100.000% mỗi tháng); lớn hơn là dữ liệu vô lý. */
const MAX_SOLVED_RATE = 1000;
const MAX_ITERATIONS = 300;

export type LoanInput =
  | { kind: 'flat' | 'reducing'; principal: number; months: number; monthlyRate: number; fees: number }
  | { kind: 'payment'; principal: number; months: number; payment: number; fees: number };

export type LoanError =
  /** Tiền vay không phải số nguyên đồng dương. */
  | 'principal'
  /** Kỳ hạn không phải số tháng nguyên từ 1 đến 360. */
  | 'months'
  /** Lãi suất được báo âm hoặc từ 100% mỗi tháng. */
  | 'rate'
  /** Tiền trả mỗi kỳ không phải số nguyên đồng dương. */
  | 'payment'
  /** Phí âm hoặc không nhỏ hơn tiền vay. */
  | 'fees'
  /** Tiền vay nhỏ hơn số tháng, không chia được mỗi tháng ít nhất 1 đ gốc. */
  | 'principalTooSmall'
  /** Tổng tiền trả ít hơn tiền vay. */
  | 'paymentTooLow'
  /** Lãi thực vượt mức giải được. */
  | 'tooHigh';

export type ScheduleRow = {
  month: number;
  payment: number;
  principal: number;
  interest: number;
  /** Dư nợ gốc còn lại sau kỳ này. */
  balance: number;
};

export type EffectiveRate = {
  effectiveMonthlyRate: number;
  effectiveAnnualRate: number;
  /** Lãi tháng theo phần trăm, hai chữ số thập phân: 2.64. */
  effectiveMonthlyPercent: number;
  /** Lãi năm theo phần trăm, một chữ số thập phân: 36.8. */
  effectiveAnnualPercent: number;
};

export type LoanResult = EffectiveRate & {
  ok: true;
  schedule: ScheduleRow[];
  /** Tiền trả kỳ đầu (lớn nhất). */
  monthlyPayment: number;
  /** Tiền trả kỳ cuối. */
  lastPayment: number;
  totalInterest: number;
  /** Tổng các kỳ trả, chưa gồm phí. */
  totalPaid: number;
  fees: number;
  /** Tổng chi phí vay: tiền lãi cộng phí. */
  totalCost: number;
  /** Lãi suất thực khi chưa tính phí (AC 2). */
  beforeFees: EffectiveRate;
  /** Lãi năm được báo (lãi tháng × 12); `null` khi chỉ biết tiền trả. */
  quotedAnnualRate: number | null;
};

export type LoanOutcome = LoanResult | { ok: false; error: LoanError };

const isMoney = (value: number) => Number.isSafeInteger(value);

/** Chia `total` thành `parts` phần nguyên, phần lẻ dồn vào các phần đầu. */
function split(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const extra = total - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

/** Giá trị hiện tại của dòng tiền trả ở lãi tháng `rate` trừ số tiền nhận. Giảm dần theo `rate`. */
function netPresentValue(received: number, payments: readonly number[], rate: number): number {
  let pv = 0;
  let factor = 1;
  for (const payment of payments) {
    factor /= 1 + rate;
    pv += payment * factor;
  }
  return pv - received;
}

/**
 * Lãi tháng làm dòng tiền trả có giá trị hiện tại bằng số tiền nhận (tỷ suất hoàn vốn), giải bằng chia đôi.
 * Tổng trả bằng số nhận thì đúng 0. Trả `null` khi tổng trả ít hơn số nhận hoặc lãi vượt mức giải được.
 */
export function solveMonthlyRate(received: number, payments: readonly number[]): number | null {
  const total = payments.reduce((sum, p) => sum + p, 0);
  if (total === received) return 0;
  if (total < received || received <= 0) return null;
  let low = 0;
  let high = 1;
  while (netPresentValue(received, payments, high) > 0) {
    if (high >= MAX_SOLVED_RATE) return null;
    low = high;
    high *= 2;
  }
  for (let i = 0; i < MAX_ITERATIONS && high - low > 1e-15; i++) {
    const mid = (low + high) / 2;
    if (netPresentValue(received, payments, mid) > 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

function round(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  const rounded = Math.round(value * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}

function effective(monthlyRate: number): EffectiveRate {
  const annual = (1 + monthlyRate) ** 12 - 1;
  return {
    effectiveMonthlyRate: monthlyRate,
    effectiveAnnualRate: annual,
    effectiveMonthlyPercent: round(monthlyRate * 100, 2),
    effectiveAnnualPercent: round(annual * 100, 1),
  };
}

function flatSchedule(principal: number, months: number, monthlyRate: number): ScheduleRow[] {
  const totalInterest = Math.round(principal * monthlyRate * months);
  const principals = split(principal, months);
  const interests = split(totalInterest, months);
  let balance = principal;
  return principals.map((p, i) => {
    const interest = interests[i] ?? 0;
    balance -= p;
    return { month: i + 1, payment: p + interest, principal: p, interest, balance };
  });
}

function reducingSchedule(principal: number, months: number, monthlyRate: number): ScheduleRow[] {
  let balance = principal;
  return split(principal, months).map((p, i) => {
    const interest = Math.round(balance * monthlyRate);
    balance -= p;
    return { month: i + 1, payment: p + interest, principal: p, interest, balance };
  });
}

/** Lịch trả khi chỉ biết tiền trả: tách lãi theo dư nợ ở lãi thực chưa tính phí, kỳ cuối trả hết gốc còn lại. */
function paymentSchedule(principal: number, months: number, payment: number, rate: number): ScheduleRow[] {
  let balance = principal;
  return Array.from({ length: months }, (_, i) => {
    const last = i === months - 1;
    const interest = last ? payment - balance : Math.min(payment, Math.round(balance * rate));
    const p = payment - interest;
    balance -= p;
    return { month: i + 1, payment, principal: p, interest, balance };
  });
}

export function calcLoan(input: LoanInput): LoanOutcome {
  const { principal, months, fees } = input;
  const fail = (error: LoanError): LoanOutcome => ({ ok: false, error });
  if (!isMoney(principal) || principal <= 0) return fail('principal');
  if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) return fail('months');
  if (input.kind === 'payment') {
    if (!isMoney(input.payment) || input.payment <= 0 || !isMoney(input.payment * months)) return fail('payment');
  } else if (!Number.isFinite(input.monthlyRate) || input.monthlyRate < 0 || input.monthlyRate >= 1) {
    return fail('rate');
  }
  if (!isMoney(fees) || fees < 0 || fees >= principal) return fail('fees');
  if (input.kind !== 'payment' && principal < months) return fail('principalTooSmall');
  if (input.kind === 'payment' && input.payment * months < principal) return fail('paymentTooLow');

  let schedule: ScheduleRow[];
  let payments: number[];
  let beforeRate: number | null;
  if (input.kind === 'payment') {
    payments = Array.from({ length: months }, () => input.payment);
    beforeRate = solveMonthlyRate(principal, payments);
    schedule = beforeRate === null ? [] : paymentSchedule(principal, months, input.payment, beforeRate);
  } else {
    schedule = input.kind === 'flat' ? flatSchedule(principal, months, input.monthlyRate) : reducingSchedule(principal, months, input.monthlyRate);
    payments = schedule.map((row) => row.payment);
    beforeRate = solveMonthlyRate(principal, payments);
  }
  const afterRate = fees === 0 ? beforeRate : solveMonthlyRate(principal - fees, payments);
  if (beforeRate === null || afterRate === null) return fail('tooHigh');

  const totalPaid = payments.reduce((sum, p) => sum + p, 0);
  const totalInterest = totalPaid - principal;
  return {
    ok: true,
    schedule,
    monthlyPayment: payments[0] ?? 0,
    lastPayment: payments.at(-1) ?? 0,
    totalInterest,
    totalPaid,
    fees,
    totalCost: totalInterest + fees,
    ...effective(afterRate),
    beforeFees: effective(beforeRate),
    quotedAnnualRate: input.kind === 'payment' ? null : input.monthlyRate * 12,
  };
}
