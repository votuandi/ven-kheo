import { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { QrCode } from '@/components/qr-code';
import type { DocumentView } from '@/core/document';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { qrMatrix } from '@/core/qr-matrix';
import { useTheme } from '@/theme';

/** Tờ chứng từ xem trước theo mockup 15: cùng nội dung với tệp PDF vì cả hai dựng từ một `DocumentView`. */
export function Paper({ view, width }: { view: DocumentView; width: number }) {
  const theme = useTheme();
  const paper = theme.paper;
  const payload = view.payment?.payload;
  const matrix = useMemo(() => (payload ? qrMatrix(payload) : null), [payload]);
  const meta = [theme.type.paperMeta, { color: theme.colors.textSecondary }];
  const body = [theme.type.paperBody, { color: theme.colors.text }];
  const amount = [theme.type.paperAmount, styles.right, { color: theme.colors.text, width: paper.amountWidth }];
  const rule = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.paperRule, paddingVertical: theme.space.xs + 3 };

  return (
    <View
      testID="document-paper"
      style={{ width, padding: paper.padding, paddingBottom: theme.space.lg, backgroundColor: theme.colors.paper, borderRadius: paper.radius, boxShadow: paper.shadow }}
    >
      <View style={[styles.row, { gap: theme.space.sm + 2, alignItems: 'flex-start' }]}>
        {view.seller.logo ? (
          <Image
            testID="document-logo"
            accessibilityLabel={t('document.logo')}
            source={{ uri: view.seller.logo }}
            style={{ width: paper.logoSize, height: paper.logoSize, borderRadius: theme.space.sm }}
          />
        ) : null}
        <View style={styles.grow}>
          <Text style={[theme.type.paperSeller, { color: theme.colors.text }]}>{view.seller.name}</Text>
          {view.seller.contact ? <Text style={meta}>{view.seller.contact}</Text> : null}
        </View>
      </View>

      <View style={[styles.row, { marginTop: theme.space.md + 2, alignItems: 'baseline' }]}>
        <Text style={[theme.type.paperTitle, styles.grow, { color: theme.colors.text }]}>{view.title}</Text>
        <Text style={meta}>{view.meta}</Text>
      </View>
      {view.customer ? <Text style={[meta, { marginTop: theme.space.xs, marginBottom: theme.space.sm + 2 }]}>{view.customer}</Text> : null}

      <View style={[styles.row, rule, { gap: theme.space.sm }]}>
        <Text style={[theme.type.paperHead, styles.grow, { color: theme.colors.textSecondary }]}>{t('document.columnItem')}</Text>
        <Text style={[theme.type.paperHead, styles.right, { color: theme.colors.textSecondary, width: paper.quantityWidth }]}>{t('document.columnQuantity')}</Text>
        <Text style={[theme.type.paperHead, styles.right, { color: theme.colors.textSecondary, width: paper.amountWidth }]}>{t('document.columnAmount')}</Text>
      </View>
      {view.lines.map((line) => (
        <View key={line.key} style={[styles.row, rule, { gap: theme.space.sm }]}>
          <Text style={[body, styles.grow]}>{line.name}</Text>
          <Text style={[body, styles.right, { width: paper.quantityWidth }]}>{line.quantity}</Text>
          <Text style={amount}>{line.amount}</Text>
        </View>
      ))}
      {view.summary.map((row, index) => (
        <View key={row.key} style={[styles.row, rule, { gap: theme.space.sm }, index > 0 ? styles.joined : null]}>
          <Text style={[body, styles.grow, styles.right]}>{row.label}</Text>
          <Text style={amount}>{row.amount}</Text>
        </View>
      ))}

      <View
        style={[
          styles.row,
          { marginTop: theme.space.sm, paddingTop: theme.space.md, gap: theme.space.md, borderTopWidth: paper.totalRuleWidth, borderTopColor: theme.colors.text },
        ]}
      >
        {matrix && view.payment ? (
          <QrCode
            testID="document-qr"
            matrix={matrix}
            size={paper.qrSize}
            accessibilityLabel={t('document.qrLabel', { amount: formatMoney(view.payment.amount) })}
          />
        ) : null}
        <View style={[styles.grow, { gap: theme.space.xxs }]}>
          <Text style={meta}>{t('document.total')}</Text>
          <Text testID="document-total" style={[theme.type.paperTotal, { color: theme.colors.text }]}>
            {view.totalText}
          </Text>
          {view.payment ? (
            <>
              <Text style={meta}>{view.payment.bankLine}</Text>
              <Text style={meta}>{view.payment.accountName}</Text>
              <Text style={meta}>{view.payment.contentLine}</Text>
            </>
          ) : null}
        </View>
      </View>

      {view.note ? <Text style={[meta, { marginTop: theme.space.md }]}>{view.note}</Text> : null}
      {view.footer ? (
        <Text
          testID="document-footer"
          style={[meta, styles.center, { marginTop: theme.space.sm + 2, paddingTop: theme.space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.paperRule }]}
        >
          {view.footer}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  right: { textAlign: 'right' },
  center: { textAlign: 'center' },
  joined: { borderTopWidth: 0, paddingTop: 0 },
});
