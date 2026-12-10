// Nội dung ảnh chia sẻ của Giá vốn món (US-09). Số lấy từ kết quả đang hiện, định dạng như màn tính.
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';

import type { GiaVonMonResult } from './calc';
import { MODULE_ID } from './schema';

type Input = {
  result: GiaVonMonResult;
  /** Chiết khấu của app giao đồ ăn (tỷ lệ thập phân); `null` khi không bán qua app. */
  commission: number | null;
  name?: string;
};

export function giaVonMonShare({ result, commission, name }: Input): ShareContent {
  const lines: ShareLine[] = [
    { key: 'gross-profit', label: t(result.grossProfit < 0 ? 'modules.gia-von-mon.share.grossLoss' : 'modules.gia-von-mon.share.grossProfit'), value: formatSignedMoney(result.grossProfit) },
  ];
  if (commission !== null) {
    const rate = formatPercent(commission);
    lines.push({
      key: 'channel-profit',
      label: t(result.grossProfitViaChannel < 0 ? 'modules.gia-von-mon.share.channelLoss' : 'modules.gia-von-mon.share.channelProfit', { rate }),
      value: formatSignedMoney(result.grossProfitViaChannel),
    });
  }
  // Giá vốn tách thành nguyên liệu (giá nhập, ẩn được), hao hụt và bao bì; bật "Ẩn giá vốn" thì cả ba gộp thành
  // "Chi phí khác". Khoản bằng 0 không hiện.
  const costs: { key: string; label: string; amount: number; group: 'cost' | 'other' }[] = [
    { key: 'ingredients', label: t('modules.gia-von-mon.share.ingredients'), amount: result.ingredientTotal, group: 'cost' },
    { key: 'waste', label: t('modules.gia-von-mon.share.waste'), amount: result.waste, group: 'other' },
    { key: 'packaging', label: t('modules.gia-von-mon.share.packaging'), amount: result.unitCost - result.ingredientTotal - result.waste, group: 'other' },
  ];
  for (const cost of costs) {
    if (cost.amount !== 0) lines.push({ key: cost.key, label: cost.label, value: formatSignedMoney(-cost.amount), amount: -cost.amount, group: cost.group });
  }
  const price = result.grossProfit + result.unitCost;
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.gia-von-mon.title'),
    headline: {
      label: t('modules.gia-von-mon.share.price'),
      value: formatMoney(price),
      loss: result.grossProfit < 0,
      secondary:
        result.costRatioPercent === null ? undefined : { label: t('modules.gia-von-mon.share.costRatio'), value: formatPercent(result.costRatioPercent / 100) },
    },
    lines,
  };
}
