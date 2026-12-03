// Mức phí cho riêng phép tính đang mở: mặc định từ bảng phí, cộng các mức người dùng sửa (AC 6).
import type { FeeRule } from '@/core/fee-table';
import { formatNumber, formatRateInput, parseMoney, parseRateInput } from '@/core/money';

import type { FeeItem } from './calc';

/** Chuỗi người dùng gõ cho từng mã phí. Thiếu mã nghĩa là đang dùng mức mặc định. */
export type FeeOverrides = Readonly<Record<string, string>>;

export type FeeRow = {
  /** Mức mặc định trong bảng phí. */
  rule: FeeRule;
  /** Mức đang dùng để tính. */
  fee: FeeItem;
  /** Chuỗi hiện trong ô sửa mức phí. */
  text: string;
  /** Mức đang dùng khác mức mặc định. */
  edited: boolean;
};

/** Chuỗi ô sửa cho mức mặc định: phần trăm `4`, `4,5`; tiền `3.000`. */
export function defaultFeeText(rule: FeeRule): string {
  return rule.type === 'percent' ? formatRateInput(rule.rate) : formatNumber(rule.amount);
}

/** Ghép mức mặc định với mức người dùng sửa. Ô sửa bỏ trống hoặc sai dạng tính là 0. */
export function resolveFees(rules: readonly FeeRule[], overrides: FeeOverrides): FeeRow[] {
  return rules.map((rule) => {
    const typed = Object.hasOwn(overrides, rule.code) ? overrides[rule.code] : undefined;
    if (typed === undefined) return { rule, fee: rule, text: defaultFeeText(rule), edited: false };
    if (rule.type === 'percent') {
      const rate = parseRateInput(typed) ?? 0;
      return { rule, fee: { ...rule, rate }, text: typed, edited: rate !== rule.rate };
    }
    const amount = parseMoney(typed) ?? 0;
    return { rule, fee: { ...rule, amount }, text: typed, edited: amount !== rule.amount };
  });
}
