// Giá bán và lãi trước quảng cáo của Lãi sàn chuyển sang Quảng cáo (US-06) qua tham số điều hướng.
import type { AdsHandoff } from '@/core/handoff';

import { calcLaiSan, type LaiSanInput } from './calc';

/** Lãi trước quảng cáo là lãi Lãi sàn khi chưa trừ khoản quảng cáo mỗi đơn đã nhập. */
export function adsHandoff(input: LaiSanInput, name?: string): AdsHandoff {
  const { profit } = calcLaiSan({ ...input, adsPerOrder: 0 });
  return { ...(name ? { name } : {}), price: input.price, profitBeforeAds: profit };
}
