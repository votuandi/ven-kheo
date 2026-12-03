import { useLocalSearchParams } from 'expo-router';

import { ModuleScreen } from '@/screens/module';

export default function ModuleRoute() {
  const { id, record } = useLocalSearchParams<{ id: string; record?: string }>();
  return <ModuleScreen id={id} recordId={record} />;
}
