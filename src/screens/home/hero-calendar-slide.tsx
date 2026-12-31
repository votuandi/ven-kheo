import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { monthCalendar } from '@/modules/chi-tieu/calc';
import { CalendarGrid, MonthNav, WEEKDAY_ROW_HEIGHT } from '@/modules/chi-tieu/calendar';
import type { ExpenseItem } from '@/modules/chi-tieu/schema';
import { useTheme } from '@/theme';

const MIN_CELL = 43;

type Props = {
  items: readonly ExpenseItem[];
  now: number;
  width: number;
  height: number;
  topInset: number;
  /** Phần đáy bị thanh category và chấm trang che. */
  bottomReserve: number;
  onOpen: () => void;
};

/** Slide Lịch chi tiêu: cùng lưới lịch với module, đổi tháng tại chỗ, chạm lưới để mở tab Lịch của Quản lý chi tiêu. */
export function HeroCalendarSlide({ items, now, width, height, topInset, bottomReserve, onOpen }: Props) {
  const theme = useTheme();
  // `null`: theo tháng hiện tại, tự sang tháng mới khi app mở qua ngày đầu tháng.
  const [anchorAt, setAnchorAt] = useState<number | null>(null);
  const anchor = anchorAt ?? now;
  const calendar = monthCalendar(items, anchor);

  // Lịch cao hết phần slide còn trống phía trên chấm trang, dù tháng có 4, 5 hay 6 tuần.
  const chrome = topInset + theme.size.touchMin + theme.space.xs + (theme.space.xs + theme.liquidGlass.rimWidth) * 2 + WEEKDAY_ROW_HEIGHT + bottomReserve;
  const cellHeight = Math.max(Math.floor((height - chrome) / calendar.weeks.length), MIN_CELL);

  return (
    <View testID="hero-slide-lich" style={{ width, height }}>
      <LinearGradient
        colors={[...theme.gradients.chiTieuHero]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.fill}
      >
        <View style={{ paddingHorizontal: theme.space.screenX, paddingTop: topInset, gap: theme.space.xs }}>
          <View style={styles.header}>
            <Text
              testID="hero-calendar-title"
              accessibilityRole="header"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[theme.type.screenTitleLarge, styles.fill, { color: theme.colors.text }]}
            >
              {t('modules.chi-tieu.calendar.title')}
            </Text>
            <MonthNav testID="hero-calendar-nav" anchorAt={anchor} onChange={setAnchorAt} />
          </View>
          <Pressable
            testID="hero-calendar-open"
            accessibilityRole="button"
            accessibilityLabel={t('modules.chi-tieu.calendar.monthLabel', {
              month: calendar.label,
              income: formatMoney(calendar.income),
              expense: formatMoney(calendar.expense),
            })}
            onPress={onOpen}
          >
            <LiquidGlassView
              variant="card"
              radius={theme.radius.card}
              contentStyle={{ paddingVertical: theme.space.xs, paddingHorizontal: theme.space.xs }}
            >
              <CalendarGrid testID="hero-calendar" calendar={calendar} now={now} cellHeight={cellHeight} maxFontScale={1} />
            </LiquidGlassView>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
});
