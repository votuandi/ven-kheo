import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { RouteParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

/** Mở màn tính của một module theo mã trong sổ; có `recordId` thì mở lại bản ghi đó. */
export function ModuleScreen({ id, recordId, params }: { id: string; recordId?: string; params?: RouteParams }) {
  const theme = useTheme();
  const { modules } = useServices();
  const module = modules.get(id);

  if (!module || module.status !== 'available') {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background, padding: theme.space.screenX }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('module.notFound')}</Text>
      </View>
    );
  }

  const { Screen } = module;
  return (
    <>
      <Stack.Screen options={{ title: t(module.title) }} />
      <Screen recordId={recordId} params={params} />
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
