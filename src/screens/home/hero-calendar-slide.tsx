import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { monthCalendar } from '@/modules/chi-tieu/calc';
import { CalendarGrid, MonthNav } from '@/modules/chi-tieu/calendar';
import type { ExpenseItem } from '@/modules/chi-tieu/schema';
import { useTheme } from '@/theme';

const WEEKDAY_ROW = 16;
const MIN_CELL = 43;
const MAX_CELL = 52;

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

/** Slide Lịch chi tiêu: cùng lưới lịch với module, đổi tháng tại chỗ, chạm lưới để mở Quản lý chi tiêu. */
export function HeroCalendarSlide({ items, now, width, height, topInset, bottomReserve, onOpen }: Props) {
  const theme = useTheme();
  // `null`: theo tháng hiện tại, tự sang tháng mới khi app mở qua ngày đầu tháng.
  const [anchorAt, setAnchorAt] = useState<number | null>(null);
  const anchor = anchorAt ?? now;
  const calendar = monthCalendar(items, anchor);

  // Tháng dài 6 tuần vẫn phải nằm gọn phía trên thanh category, nên chiều cao ô tính cho 6 hàng.
  const chrome = topInset + theme.size.touchMin + theme.space.xs + theme.space.xs * 2 + WEEKDAY_ROW + bottomReserve;
  const cellHeight = Math.min(Math.max(Math.floor((height - chrome) / 6), MIN_CELL), MAX_CELL);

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
