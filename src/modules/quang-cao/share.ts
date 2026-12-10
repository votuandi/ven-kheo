// Nội dung ảnh chia sẻ của Quảng cáo (US-09). Số lấy từ kết quả đang hiện, định dạng như màn tính (AC 3).
import { t } from '@/core/i18n';
import { formatMoney, formatRatio, formatSignedMoney } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';

import type { QuangCaoResult } from './calc';
import { MODULE_ID } from './schema';

type Input = {
  result: QuangCaoResult;
  price: number;
  profitBeforeAds: number;
  name?: string;
};

/** Chỉ gọi khi có ROAS hòa vốn (chưa lỗ trước quảng cáo). */
export function quangCaoShare({ result, price, profitBeforeAds, name }: Input): ShareContent {
  const lines: ShareLine[] = [
    { key: 'price', label: t('modules.quang-cao.fields.price'), value: formatMoney(price) },
    { key: 'profit-before-ads', label: t('modules.quang-cao.fields.profitBeforeAds'), value: formatSignedMoney(profitBeforeAds) },
  ];
  if (result.targetRoas !== null) lines.push({ key: 'target-roas', label: t('modules.quang-cao.target.roas'), value: formatRatio(result.targetRoas) });
  if (result.status !== null && result.actualSpendPerOrder !== null && result.profitAfterAds !== null) {
    const profit = result.profitAfterAds;
    lines.push({ key: 'actual-spend', label: t('modules.quang-cao.rows.actualSpend'), value: formatMoney(result.actualSpendPerOrder) });
    // Lỗ sau quảng cáo: chữ "Lỗ" và dấu trừ như khối chiến dịch (AC 7).
    lines.push({
      key: 'profit-after',
      label: t(profit < 0 ? 'modules.quang-cao.rows.lossAfter' : 'modules.quang-cao.rows.profitAfter'),
      value: formatSignedMoney(profit),
    });
    if (result.dailyProfitApprox !== null) {
      const daily = result.dailyProfitApprox;
      lines.push({
        key: 'daily',
        label: t(daily < 0 ? 'modules.quang-cao.rows.dailyLoss' : 'modules.quang-cao.rows.daily'),
        value: t('modules.quang-cao.rows.approx', { amount: formatSignedMoney(daily).replace(/^\+/, '') }),
      });
    }
  }
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.quang-cao.title'),
    headline: {
      label: t('modules.quang-cao.breakEven.label'),
      value: result.breakEvenRoas === null ? '' : formatRatio(result.breakEvenRoas),
      loss: false,
      secondary: { label: t('modules.quang-cao.maxSpend.label'), value: formatMoney(result.maxSpendPerOrder) },
    },
    lines,
  };
}
