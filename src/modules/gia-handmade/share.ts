// Nội dung ảnh chia sẻ của Giá handmade (US-09). Số lấy từ kết quả đang hiện, định dạng như màn tính (AC 3).
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';

import type { GiaHandmadeResult } from './calc';
import { MODULE_ID } from './schema';

type Input = {
  result: GiaHandmadeResult;
  /** Hệ số sỉ, lẻ đã định dạng như nhãn ô giá, ví dụ `1,5`. */
  wholesaleFactor: string;
  retailFactor: string;
  name?: string;
};

export function giaHandmadeShare({ result, wholesaleFactor, retailFactor, name }: Input): ShareContent {
  const profitLine = (key: string, profit: number, gain: 'wholesaleProfit' | 'retailProfit', loss: 'wholesaleLoss' | 'retailLoss'): ShareLine => ({
    key,
    // Lỗ: chữ "Lỗ" và dấu trừ như ô giá trên màn tính (AC 7).
    label: t(`modules.gia-handmade.share.${profit < 0 ? loss : gain}`),
    value: formatSignedMoney(profit),
  });
  const lines: ShareLine[] = [
    { key: 'wholesale', label: t('modules.gia-handmade.share.wholesale', { factor: wholesaleFactor }), value: formatMoney(result.wholesalePrice) },
    profitLine('wholesale-profit', result.wholesaleProfit, 'wholesaleProfit', 'wholesaleLoss'),
    profitLine('retail-profit', result.retailProfit, 'retailProfit', 'retailLoss'),
  ];
  // Giá vốn tách thành vật tư (giá nhập, ẩn được), công làm và chi phí chung; bật "Ẩn giá vốn" thì cả ba gộp
  // thành "Chi phí khác" (AC 4). Khoản bằng 0 không hiện.
  const costs: { key: string; label: string; amount: number; group: 'cost' | 'other' }[] = [
    { key: 'materials', label: t('modules.gia-handmade.share.materials'), amount: result.materialTotal, group: 'cost' },
    { key: 'labor', label: t('modules.gia-handmade.share.labor'), amount: result.labor, group: 'other' },
    { key: 'overhead', label: t('modules.gia-handmade.share.overhead'), amount: result.overhead, group: 'other' },
  ];
  for (const cost of costs) {
    if (cost.amount !== 0) lines.push({ key: cost.key, label: cost.label, value: formatSignedMoney(-cost.amount), amount: -cost.amount, group: cost.group });
  }
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.gia-handmade.title'),
    headline: {
      label: t('modules.gia-handmade.share.retail', { factor: retailFactor }),
      value: formatMoney(result.retailPrice),
      loss: result.retailProfit < 0,
      secondary:
        result.retailMarginPercent === null
          ? undefined
          : { label: t('modules.gia-handmade.share.margin'), value: formatPercent(result.retailMarginPercent / 100).replace('-', '−') },
    },
    lines,
  };
}
