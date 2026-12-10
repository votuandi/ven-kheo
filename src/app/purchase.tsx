import { useLocalSearchParams } from 'expo-router';

import { parsePaywallSource } from '@/core/paywall';
import { PurchaseScreen } from '@/screens/purchase';

export default function PurchaseRoute() {
  const { source, module } = useLocalSearchParams<{ source?: string; module?: string }>();
  return <PurchaseScreen source={parsePaywallSource(source)} module={module || undefined} />;
}
