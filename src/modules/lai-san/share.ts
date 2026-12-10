// Nội dung ảnh chia sẻ của Lãi sàn (US-09). Số lấy thẳng từ kết quả đang hiện và định dạng bằng
// đúng hàm của màn kết quả, để ảnh khớp tuyệt đối với màn tính (AC 3).
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatSignedMoney, parseMoneyOrZero } from '@/core/money';
import type { ShareContent, ShareLine } from '@/core/share';

import type { LaiSanResult } from './calc';
import { FIELDS, MODULE_ID, type MoneyTexts } from './schema';

type Input = {
  result: LaiSanResult;
  texts: MoneyTexts;
  platformName: string;
  /** Tên sản phẩm đã lưu hoặc nhận từ module khác; không có thì dùng tên module. */
  name?: string;
};

export function laiSanShare({ result, texts, platformName, name }: Input): ShareContent {
  const lines: ShareLine[] = [];
  for (const field of FIELDS) {
    const value = parseMoneyOrZero(texts[field.key]);
    if (field.key === 'price') {
      lines.push({ key: 'price', label: t(field.label), value: formatMoney(value) });
      continue;
    }
    // Ô phụ bỏ trống thì không hiện, như từng dòng ở khối kết quả.
    if (field.required || value !== 0) {
      // Giá vốn ẩn được; đóng gói gộp cùng giá vốn thành "Chi phí khác" như mockup (AC 4).
      const group = field.key === 'cost' ? 'cost' : field.key === 'packaging' ? 'other' : undefined;
      lines.push({ key: field.key, label: t(field.label), value: formatSignedMoney(-value), amount: -value, group });
    }
    if (field.key === 'cost') {
      // Các khoản phí sàn gộp một dòng như mockup 09; tổng bằng tổng phí sàn của màn kết quả.
      lines.push({ key: 'fees', label: t('share.platformFees'), value: formatSignedMoney(-result.feeTotal), amount: -result.feeTotal });
    }
  }
  return {
    moduleId: MODULE_ID,
    title: name ?? t('modules.lai-san.title'),
    context: platformName,
    headline: {
      // Lỗ: chữ "Lỗ" và dấu trừ như khối kết quả (AC 7).
      label: t(result.isLoss ? 'modules.lai-san.result.loss' : 'modules.lai-san.result.profit'),
      value: formatSignedMoney(result.profit),
      loss: result.isLoss,
      secondary:
        result.marginPercent === null ? undefined : { label: t('modules.lai-san.result.margin'), value: formatPercent(result.marginPercent / 100) },
    },
    lines,
  };
}
