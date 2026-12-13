import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GuidedTourModal } from '@/components/guided-tour';
import {
  buildModuleTourSteps,
  GUIDED_TOUR_KEY,
  isModuleTourNeeded,
  markModuleTourSeen,
  parseGuidedTourState,
} from '@/core/guided-tour';
import type { RouteParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import { usePreference, useServices } from '@/core/services';
import { useTheme } from '@/theme';

/** Mở màn tính của một module theo mã trong sổ; có `recordId` thì mở lại bản ghi đó. */
export function ModuleScreen({ id, recordId, params }: { id: string; recordId?: string; params?: RouteParams }) {
  const theme = useTheme();
  const { modules, preferences } = useServices();
  const module = modules.get(id);
  const rawTour = usePreference(GUIDED_TOUR_KEY);
  const tourState = useMemo(() => parseGuidedTourState(rawTour), [rawTour]);
  const moduleTourSteps = useMemo(
    () => (module && module.status === 'available' ? buildModuleTourSteps(module) : []),
    [module],
  );

  if (!module || module.status !== 'available') {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background, padding: theme.space.screenX }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('module.notFound')}</Text>
      </View>
    );
  }

  const showModuleTour = isModuleTourNeeded(tourState, module.id);
  const finishModuleTour = () => preferences.set(GUIDED_TOUR_KEY, markModuleTourSeen(tourState, module.id));

  const { Screen } = module;
  return (
    <>
      <Stack.Screen options={{ title: t(module.title) }} />
      <Screen recordId={recordId} params={params} />
      <GuidedTourModal
        testID="module-guided-tour"
        visible={showModuleTour}
        steps={moduleTourSteps}
        onComplete={finishModuleTour}
        onSkip={finishModuleTour}
      />
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
