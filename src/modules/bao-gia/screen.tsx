import { fromQuoteLinesParams } from '@/core/handoff';
import type { ModuleScreenProps } from '@/core/module-registry';

import { QuoteEditor } from './editor';
import { QuoteList } from './list';

/**
 * Màn Báo giá (US-16): danh sách báo giá; mở một báo giá đã lưu thì vào màn lập báo giá. Nhận một hạng mục từ
 * module khác (Giá công freelancer US-18, Dự toán sửa nhà US-19) thì tạo báo giá mới có đúng các hạng mục đó.
 */
export function BaoGiaScreen({ recordId, params }: ModuleScreenProps) {
  if (recordId) return <QuoteEditor key={recordId} recordId={recordId} />;
  return <QuoteList incoming={fromQuoteLinesParams(params)} />;
}
