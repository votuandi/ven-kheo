import type { ComponentRef, Ref } from 'react';
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { t } from '@/core/i18n';
import { SHARE_IMAGE, type ShareContent, type ShareLine } from '@/core/share';
import { fontFamilies, useTheme } from '@/theme';

/** Chiều rộng gốc của khung ảnh trong mockup 09; mọi cỡ chữ và khoảng cách nhân theo chiều rộng thật. */
const BASE_WIDTH = 300;

type Props = {
  content: ShareContent;
  /** Dòng đã xử lý "Ẩn giá vốn". */
  lines: readonly ShareLine[];
  /** Ngày tính đã định dạng, ví dụ `11/11/2026`. */
  date: string;
  showLogo: boolean;
  width: number;
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * Tấm ảnh chia sẻ kết quả (US-09): dùng chung cho mọi module, chỉ khác danh sách dòng.
 * Tỷ lệ 4 : 5 của ảnh 1080 × 1350; chữ không theo cỡ chữ hệ thống vì ảnh là tệp gửi đi.
 */
export function ShareCard({ content, lines, date, showLogo, width, ref }: Props) {
  const theme = useTheme();
  const k = width / BASE_WIDTH;
  const size = (fontSize: number, weight: 400 | 500 | 600 | 700 = 400): TextStyle => ({
    fontFamily: fontFamilies[weight],
    fontSize: fontSize * k,
    lineHeight: Math.round(fontSize * 1.35 * k),
  });
  const { headline } = content;
  const context = content.context ? `${content.context} · ${date}` : date;

  return (
    <View
      ref={ref}
      collapsable={false}
      testID="share-card"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('share.preview')}
      style={{
        width,
        height: (width * SHARE_IMAGE.height) / SHARE_IMAGE.width,
        backgroundColor: theme.colors.background,
        borderRadius: 12 * k,
        paddingTop: 22 * k,
        paddingHorizontal: 22 * k,
        paddingBottom: 16 * k,
      }}
    >
      <Text allowFontScaling={false} numberOfLines={1} style={[size(12), { color: theme.colors.textSecondary }]}>
        {context}
      </Text>
      <Text allowFontScaling={false} testID="share-card-title" numberOfLines={2} style={[size(20, 700), { color: theme.colors.text, marginTop: 2 * k }]}>
        {content.title}
      </Text>
      <View
        style={[
          styles.headline,
          {
            marginTop: 14 * k,
            borderRadius: 14 * k,
            paddingVertical: 14 * k,
            paddingHorizontal: 16 * k,
            gap: 8 * k,
            backgroundColor: headline.loss ? theme.colors.negative : theme.colors.primarySurface,
          },
        ]}
      >
        <View style={styles.main}>
          <Text allowFontScaling={false} style={[size(11), { color: theme.colors.onPrimaryMuted }]}>
            {headline.label}
          </Text>
          <Text
            allowFontScaling={false}
            testID="share-card-value"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[size(30, 700), styles.number, { color: theme.colors.onPrimary, lineHeight: 36 * k }]}
          >
            {headline.value}
          </Text>
        </View>
        {headline.secondary ? (
          <View style={styles.side}>
            <Text allowFontScaling={false} style={[size(11), { color: theme.colors.onPrimaryMuted }]}>
              {headline.secondary.label}
            </Text>
            <Text allowFontScaling={false} testID="share-card-secondary" style={[size(16, 700), styles.number, { color: theme.colors.onPrimaryHighlight }]}>
              {headline.secondary.value}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ marginTop: 14 * k, gap: 7 * k }}>
        {lines.map((line, index) => (
          <View key={line.key} style={styles.line}>
            <Text allowFontScaling={false} style={[size(13), styles.main, { color: index === 0 ? theme.colors.text : theme.colors.textTertiary }]}>
              {line.label}
            </Text>
            <Text
              allowFontScaling={false}
              testID={`share-line-${line.key}`}
              style={[size(13, index === 0 ? 600 : 400), styles.number, { color: theme.colors.text }]}
            >
              {line.value}
            </Text>
          </View>
        ))}
      </View>
      {showLogo ? (
        <View
          testID="share-card-logo"
          style={[
            styles.footer,
            { paddingTop: 10 * k, gap: 8 * k, borderTopWidth: Math.max(1, k), borderTopColor: theme.colors.divider },
          ]}
        >
          <Image source={require('../../assets/images/icon.png')} style={{ width: 20 * k, height: 20 * k, borderRadius: 6 * k }} />
          <Text allowFontScaling={false} style={[size(12, 600), { color: theme.colors.text }]}>
            {t('share.footer')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headline: { flexDirection: 'row', alignItems: 'flex-end' },
  main: { flex: 1 },
  side: { alignItems: 'flex-end' },
  line: { flexDirection: 'row', alignItems: 'center' },
  number: { fontVariant: ['tabular-nums'] },
  footer: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center' },
});
