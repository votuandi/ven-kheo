import type { ModuleScreenProps } from '@/core/module-registry';

import { QuoteEditor } from './editor';
import { QuoteList } from './list';

/** Màn Báo giá (US-16): danh sách báo giá; mở một báo giá đã lưu thì vào màn lập báo giá. */
export function BaoGiaScreen({ recordId }: ModuleScreenProps) {
  return recordId ? <QuoteEditor key={recordId} recordId={recordId} /> : <QuoteList />;
}
