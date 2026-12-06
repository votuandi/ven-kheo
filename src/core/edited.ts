import { formatDate } from '@/core/fee-notice';
import { t } from '@/core/i18n';

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(ms: number): number {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "sửa hôm nay", "sửa hôm qua", "sửa 3 ngày trước", từ tuần thứ hai là ngày `sửa 03/08/2026`. Theo ngày lịch của máy. */
export function formatEdited(savedAt: number, now: number): string {
  // Làm tròn để ngày đổi giờ mùa hè (23 hoặc 25 giờ) vẫn tính là một ngày.
  const days = Math.round((startOfDay(now) - startOfDay(savedAt)) / DAY_MS);
  if (days <= 0) return t('saved.edited.today');
  if (days === 1) return t('saved.edited.yesterday');
  if (days < 7) return t('saved.edited.days', { count: days });
  return t('saved.edited.date', { date: formatDate(savedAt) });
}
