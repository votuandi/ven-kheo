import { useLocalSearchParams } from 'expo-router';

import { ModuleScreen } from '@/screens/module';

export default function ModuleRoute() {
  const { id, record, ...rest } = useLocalSearchParams<Record<string, string | string[]>>();
  // Tham số còn lại chuyển nguyên cho màn tính (dữ liệu từ module khác, src/core/handoff.ts).
  const params = Object.fromEntries(Object.entries(rest).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : [])));
  return <ModuleScreen id={typeof id === 'string' ? id : ''} recordId={typeof record === 'string' ? record : undefined} params={params} />;
}
