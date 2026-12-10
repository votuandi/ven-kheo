import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AdPlacement } from '@/core/ads';
import { useEntitlement, useServices } from '@/core/services';

type State = 'loading' | 'loaded' | 'failed';

/**
 * Chỗ đặt banner quảng cáo (US-11), chỉ dùng ở Trang chủ và Đã lưu. Đã mua bất kỳ gói nào thì không có gì (AC 6).
 * Banner chưa tải xong hoặc không tải được thì chỗ đặt không chiếm chỗ và không chặn thao tác (AC 9).
 */
export function AdSlot({ placement, style }: { placement: AdPlacement; /** Chỉ áp khi banner đã tải, để chỗ thu lại không để khoảng trắng. */ style?: StyleProp<ViewStyle> }) {
  const { ads } = useServices();
  const noAds = useEntitlement('noAds');
  const [state, setState] = useState<State>('loading');
  const Banner = ads.Banner;
  if (noAds || !Banner || state === 'failed') return null;
  return (
    <View testID={`ad-slot-${placement}`} style={state === 'loaded' ? style : styles.collapsed}>
      <Banner placement={placement} onLoad={() => setState('loaded')} onError={() => setState('failed')} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Đang tải: banner vẫn gắn để tải, nhưng không chiếm chỗ và không nhận chạm.
  collapsed: { height: 0, overflow: 'hidden', pointerEvents: 'none' },
});
