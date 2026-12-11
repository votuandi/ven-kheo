import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import { useTheme } from '@/theme';

type BentoRow =
  | { kind: 'wide'; item: ModuleDefinition; accent: boolean }
  | { kind: 'pair'; left: ModuleDefinition; right?: ModuleDefinition };

/**
 * Chia danh sách module thành bố cục Bento Grid bất đối xứng cân mắt:
 * [Thẻ rộng 2 cột] -> [Cặp 2 thẻ vuông] -> [Cặp 2 thẻ vuông] -> lặp lại.
 */
export function buildBentoRows(items: readonly ModuleDefinition[]): BentoRow[] {
  const rows: BentoRow[] = [];
  let i = 0;
  let blockIndex = 0;
  while (i < items.length) {
    const remaining = items.length - i;
    if (remaining === 1 || blockIndex % 3 === 0) {
      rows.push({ kind: 'wide', item: items[i] as ModuleDefinition, accent: i === 0 });
      i += 1;
    } else {
      rows.push({ kind: 'pair', left: items[i] as ModuleDefinition, right: items[i + 1] });
      i += 2;
    }
    blockIndex += 1;
  }
  return rows;
}

type Props = {
  items: readonly ModuleDefinition[];
  onOpen: (module: ModuleDefinition) => void;
  testIDPrefix?: 'module-tile' | 'explore-tile';
};

export function BentoGrid({ items, onOpen, testIDPrefix = 'module-tile' }: Props) {
  const theme = useTheme();
  const rows = buildBentoRows(items);

  const renderTile = (module: ModuleDefinition, wide: boolean, accent: boolean) => {
    const comingSoon = module.status === 'coming-soon';
    const tileTestId = `${comingSoon ? 'explore-tile' : testIDPrefix}-${module.id}`;
    const accessibilityLabel = `${t(module.title)}. ${comingSoon ? t('home.comingSoon') : t(module.summary)}`;

    if (accent && !comingSoon) {
      return (
        <Pressable
          key={module.id}
          testID={tileTestId}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={() => onOpen(module)}
          style={({ pressed }) => [
            styles.wideOuter,
            {
              borderRadius: theme.radius.card + 4,
              boxShadow: theme.elevation.raised,
            },
            pressed ? { opacity: 0.92, transform: [{ scale: 0.985 }] } : null,
          ]}
        >
          <LinearGradient
            colors={[theme.colors.primary, theme.colors.primarySurface, theme.colors.primaryDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.wideAccentInner,
              {
                borderRadius: theme.radius.card + 4,
                borderColor: theme.glass.onPrimaryBorderColor,
                borderWidth: 1,
                padding: theme.space.lg,
                gap: theme.space.md,
              },
            ]}
          >
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: theme.glass.onPrimaryFill,
                  borderColor: theme.glass.onPrimaryBorderColor,
                  borderWidth: 1,
                  borderRadius: theme.radius.tile,
                },
              ]}
            >
              <ModuleIcon icon={module.icon} size={26} color={theme.colors.onPrimary} />
            </View>
            <View style={{ flex: 1, gap: theme.space.xxs }}>
              <Text style={[theme.type.tileTitle, { color: theme.colors.onPrimary }]}>{t(module.title)}</Text>
              <Text numberOfLines={2} style={[theme.type.tileSummary, { color: theme.colors.onPrimaryMuted }]}>
                {t(module.summary)}
              </Text>
            </View>
            <View
              style={[
                styles.arrowPill,
                { backgroundColor: theme.glass.onPrimaryFill, borderRadius: theme.radius.pill },
              ]}
            >
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right' }}
                size={16}
                tintColor={theme.colors.onPrimary}
              />
            </View>
          </LinearGradient>
        </Pressable>
      );
    }

    return (
      <Pressable
        key={module.id}
        testID={tileTestId}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => onOpen(module)}
        style={({ pressed }) => [
          wide ? styles.wideOuter : styles.halfOuter,
          pressed ? { opacity: 0.88, transform: [{ scale: 0.985 }] } : null,
        ]}
      >
        <LiquidGlassView
          variant="card"
          radius={theme.radius.card + 2}
          style={comingSoon ? { opacity: 0.82 } : undefined}
          contentStyle={[
            wide ? styles.wideGlassContent : styles.halfGlassContent,
            {
              padding: theme.space.cardX + 2,
              gap: theme.space.sm + 2,
              minHeight: wide ? 86 : 124,
            },
          ]}
        >
          <View style={wide ? styles.wideIconRow : styles.halfTopRow}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: comingSoon ? theme.colors.goldTint : theme.colors.primaryTint,
                  borderRadius: theme.radius.tile,
                },
              ]}
            >
              <ModuleIcon
                icon={module.icon}
                size={22}
                color={comingSoon ? theme.colors.goldText : theme.colors.primary}
              />
            </View>
            {comingSoon ? (
              <View
                style={[
                  styles.soonBadge,
                  { backgroundColor: theme.colors.goldTint, borderRadius: theme.radius.pill },
                ]}
              >
                <Text style={[theme.type.caption, { color: theme.colors.goldText }]}>{t('home.comingSoon')}</Text>
              </View>
            ) : null}
          </View>

          <View style={{ flex: wide ? 1 : undefined, gap: theme.space.xxs }}>
            <Text numberOfLines={1} style={[theme.type.tileTitle, { color: theme.colors.text }]}>
              {t(module.title)}
            </Text>
            <Text
              numberOfLines={2}
              style={[
                theme.type.tileSummary,
                { color: comingSoon ? theme.colors.goldText : theme.colors.textSecondary },
              ]}
            >
              {comingSoon ? t('home.comingSoon') : t(module.summary)}
            </Text>
          </View>

          {wide && !comingSoon ? (
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={15}
              tintColor={theme.colors.textSecondary}
            />
          ) : null}
        </LiquidGlassView>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: theme.space.cardGap }} testID="home-bento-grid">
      {rows.map((row) =>
        row.kind === 'wide' ? (
          renderTile(row.item, true, row.accent)
        ) : (
          <View key={row.left.id} style={[styles.pairRow, { gap: theme.space.cardGap }]}>
            {renderTile(row.left, false, false)}
            {row.right ? renderTile(row.right, false, false) : <View style={styles.halfOuter} />}
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wideOuter: { width: '100%' },
  halfOuter: { flex: 1 },
  pairRow: { flexDirection: 'row' },
  wideAccentInner: { flexDirection: 'row', alignItems: 'center' },
  wideGlassContent: { flexDirection: 'row', alignItems: 'center' },
  halfGlassContent: { justifyContent: 'space-between' },
  wideIconRow: { flexDirection: 'row', alignItems: 'center' },
  halfTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBadge: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowPill: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  soonBadge: { paddingHorizontal: 8, paddingVertical: 3 },
});
