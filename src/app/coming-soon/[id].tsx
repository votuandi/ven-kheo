import { useLocalSearchParams } from 'expo-router';

import { ComingSoon } from '@/screens/coming-soon';

export default function ComingSoonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ComingSoon id={id} />;
}
