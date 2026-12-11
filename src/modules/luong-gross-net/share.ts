// Nội dung ảnh chia sẻ của Lương gross/net (US-21). Số lấy từ kết quả đang hiện, định dạng như màn tính.
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';

import type { SalaryBreakdown } from './calc';
import { MODULE_ID, type Direction } from './schema';

type Input = { direction: Direction; result: SalaryBreakdown; effectiveDate: string; name?: string };

export function luongShare({ direction, result, effectiveDate, name }: Input): ShareContent {
  const lines: ShareLine[] = [
    { key: 'gross', label: t('modules.luong-gross-net.lines.gross'), value: formatMoney(result.gross) },
    { key: 'insurance', label: t('modules.luong-gross-net.lines.insurance'), value: formatSignedMoney(-result.insurance) },
    { key: 'tax', label: t('modules.luong-gross-net.lines.tax'), value: formatSignedMoney(-result.tax) },
    { key: 'employer', label: t('modules.luong-gross-net.lines.employerCost'), value: formatMoney(result.employerCost) },
  ];
  const toNet = direction === 'grossToNet';
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.luong-gross-net.title'),
    context: t('modules.luong-gross-net.effective', { date: effectiveDate }),
    headline: {
      label: t(toNet ? 'modules.luong-gross-net.result.net' : 'modules.luong-gross-net.result.gross'),
      value: formatMoney(toNet ? result.net : result.gross),
      loss: false,
      secondary: result.gross > 0 ? { label: t('modules.luong-gross-net.result.kept'), value: formatPercent(result.net / result.gross) } : undefined,
    },
    lines,
  };
}
