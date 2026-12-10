import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { fromShareParams } from '@/core/share';
import { ShareScreen } from '@/screens/share';

export default function ShareRoute() {
  const { content } = useLocalSearchParams<{ content?: string }>();
  const [parsed] = useState(() => fromShareParams({ content }));
  return <ShareScreen content={parsed} />;
}
