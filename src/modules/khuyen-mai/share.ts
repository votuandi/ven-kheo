// Nội dung ảnh chia sẻ của Khuyến mãi (US-09). Số lấy từ kết quả đang hiện, định dạng như màn tính (AC 3).
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import type { ShareContent } from '@/core/share';

import type { DiscountType, KhuyenMaiResult } from './calc';
import { MODULE_ID } from './schema';

type Input = {
  result: KhuyenMaiResult;
  type: DiscountType;
  /** Mô tả mức giảm, ví dụ "Giảm 20%". */
  detail: string;
  platform?: string;
  name?: string;
};

export function khuyenMaiShare({ result, type, detail, platform, name }: Input): ShareContent {
  const bundle = type === 'buyXgetY';
  const profitLabel = bundle
    ? result.isLoss
      ? 'modules.khuyen-mai.share.orderLoss'
      : 'modules.khuyen-mai.share.orderProfit'
    : result.isLoss
      ? 'modules.khuyen-mai.share.loss'
      : 'modules.khuyen-mai.share.profit';
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.khuyen-mai.title'),
    context: platform ? `${platform} · ${detail}` : detail,
    headline: {
      // Lỗ: chữ "Lỗ" và dấu trừ như màn tính (AC 7).
      label: t(profitLabel),
      value: formatSignedMoney(result.profitAfter),
      loss: result.isLoss,
      secondary:
        result.marginAfterPercent === null
          ? undefined
          : { label: t('modules.khuyen-mai.compare.margin'), value: formatPercent(result.marginAfterPercent / 100) },
    },
    lines: [
      {
        key: 'price-before',
        label: t(bundle ? 'modules.khuyen-mai.share.orderRevenueBefore' : 'modules.khuyen-mai.share.priceBefore'),
        value: formatMoney(result.priceBefore),
      },
      {
        key: 'price-after',
        label: t(bundle ? 'modules.khuyen-mai.share.orderRevenueAfter' : 'modules.khuyen-mai.share.priceAfter'),
        value: formatMoney(result.priceAfter),
      },
      { key: 'total-cost', label: t('modules.khuyen-mai.share.totalCost'), value: formatSignedMoney(-result.totalCostAfter) },
      { key: 'profit-before', label: t('modules.khuyen-mai.share.profitBefore'), value: formatSignedMoney(result.profitBefore) },
    ],
  };
}
