import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { paywallHref } from '@/core/paywall';
import { countModuleRecords, useServices } from '@/core/services';

/**
 * Chặn tạo bản ghi mới khi module đã đầy chỗ lưu miễn phí (US-11, AC 1). Bị chặn thì mở màn Mua gói và giữ
 * thao tác lại; màn tính nằm dưới nên số đã nhập còn nguyên. Mua xong, màn Mua gói đóng thì thao tác được
 * hoàn tất tự động (AC 2). Lưu đè bản đang mở không tạo bản mới nên không đi qua đây.
 */
export function useSaveGate(): (moduleId: string, create: () => void) => void {
  const router = useRouter();
  const { entitlements, records, paywall } = useServices();
  return useCallback(
    (moduleId, create) => {
      const allowed = () => entitlements.canCreateRecord(moduleId, countModuleRecords(records.list(), moduleId));
      if (allowed()) {
        create();
        return;
      }
      paywall.hold({ canResume: allowed, resume: create });
      router.push(paywallHref('record-limit', moduleId));
    },
    [entitlements, paywall, records, router],
  );
}
