import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { documentFileName, documentHtml, documentView, type BusinessDocument, type PaperColors } from '@/core/document';
import { t } from '@/core/i18n';
import { paywallHref } from '@/core/paywall';
import { useEntitlement, useSellerProfile, useServices } from '@/core/services';
import { useTheme, type Theme } from '@/theme';

import { Paper } from './paper';

type Status = 'saved' | 'failed' | null;

/** Màu in trên giấy, lấy từ theme sáng: tờ chứng từ luôn là giấy trắng. */
export function paperColors(theme: Theme): PaperColors {
  return {
    paper: theme.colors.paper,
    paperRule: theme.colors.paperRule,
    text: theme.colors.text,
    textSecondary: theme.colors.textSecondary,
    logoFill: theme.colors.background,
  };
}

/**
 * Màn xem trước chứng từ PDF (US-15, mockup 15): tờ chứng từ khổ A5 với mã VietQR, gửi qua bảng chia sẻ
 * (Zalo) hoặc lưu tệp. Dùng chung cho Báo giá, Phiếu thu và Phiếu thu tiền trọ.
 */
export function DocumentScreen({ doc }: { doc: BusinessDocument | null }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { analytics, documents, entitlements, paywall } = useServices();
  const profile = useSellerProfile();
  const branding = useEntitlement('documentBranding');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const view = useMemo(() => (doc ? documentView(doc, profile, { branding }) : null), [doc, profile, branding]);

  if (!doc || !view) {
    return (
      <View style={[styles.grow, { padding: theme.space.screenX }]}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('document.notFound')}</Text>
      </View>
    );
  }

  const paperWidth = Math.min(theme.paper.maxWidth, windowWidth - 2 * theme.space.screenX);
  const missingProfile = !profile?.name.trim();
  const missingBank = !profile?.bank;

  // Dựng PDF ngay trên máy từ đúng bản đang xem trước, rồi gửi hoặc lưu. Sự kiện chỉ mang loại chứng từ.
  const run = async (action: 'share' | 'save') => {
    setBusy(true);
    setStatus(null);
    try {
      const name = documentFileName(doc);
      const uri = await documents.toPdf(documentHtml(view, paperColors(theme)), name);
      if (action === 'share') await documents.share(uri);
      else if ((await documents.save(uri, name)) === 'cancelled') return;
      else setStatus('saved');
      analytics.track('document_exported', { kind: doc.kind, action });
    } catch {
      setStatus('failed');
    } finally {
      setBusy(false);
    }
  };

  const unlockBranding = () => {
    paywall.hold({ canResume: () => entitlements.has('documentBranding'), resume: () => {} });
    router.push(paywallHref('document-branding'));
  };

  return (
    <View testID="document-screen" style={styles.grow}>
      <ScrollView
        style={styles.grow}
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.lg, gap: theme.space.md }}
      >
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
          {t('document.previewMeta', { kind: t(`document.kindName.${doc.kind}`), number: doc.number })}
        </Text>
        {missingProfile || missingBank ? (
          // Lần xuất đầu tiên: nhập hồ sơ và tài khoản một lần (user journey 1). Không có tài khoản vẫn xuất được (AC 3).
          <GlassCard testID="document-profile-prompt">
            <View style={{ paddingVertical: theme.space.md, gap: theme.space.sm }}>
              <Text style={[theme.type.body, { color: theme.colors.text }]}>{t(missingProfile ? 'document.noProfile' : 'document.noBank')}</Text>
              <Pressable
                testID="document-open-profile"
                accessibilityRole="button"
                onPress={() => router.push('/seller-profile')}
                hitSlop={theme.space.sm}
                style={{ minHeight: theme.size.touchMin, justifyContent: 'center', alignSelf: 'flex-start' }}
              >
                <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t(missingProfile ? 'document.openProfile' : 'document.addBank')}</Text>
              </Pressable>
            </View>
          </GlassCard>
        ) : null}
        <View style={styles.center}>
          <Paper view={view} width={paperWidth} />
        </View>
        {branding ? null : (
          // Bản miễn phí có dòng "Tạo bằng Vén Khéo"; chạm để mở màn Mua gói. Màn hình không tự kiểm gói (quy tắc 9).
          <Pressable testID="document-branding-locked" accessibilityRole="button" onPress={unlockBranding} style={{ minHeight: theme.size.touchMin, justifyContent: 'center' }}>
            <Text style={[theme.type.caption, styles.centerText, { color: theme.colors.textSecondary }]}>{t('document.brandingHint')}</Text>
          </Pressable>
        )}
        {status ? (
          <Text testID={`document-status-${status}`} accessibilityLiveRegion="polite" style={[theme.type.body, styles.centerText, { color: status === 'failed' ? theme.colors.negative : theme.colors.positive }]}>
            {t(status === 'saved' ? 'document.saved' : 'document.failed')}
          </Text>
        ) : null}
      </ScrollView>
      <View style={[styles.row, { gap: theme.space.sm, paddingHorizontal: theme.space.xl, paddingTop: theme.space.sm, paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md) }]}>
        <Button testID="document-share" variant="primary" label={t('document.share')} disabled={busy} onPress={() => void run('share')} style={styles.grow} />
        <Button testID="document-save" variant="outline" label={t('document.save')} disabled={busy} onPress={() => void run('save')} style={styles.grow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row' },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
});
