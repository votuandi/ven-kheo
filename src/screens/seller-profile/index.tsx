import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleIcon } from '@/components/module-icon';
import { banks, findBank } from '@/core/banks';
import { toDocumentParams, type BusinessDocument } from '@/core/document';
import { t } from '@/core/i18n';
import { paywallHref } from '@/core/paywall';
import {
  emptySellerProfile,
  isBankAccountValid,
  normalizeAccountName,
  SELLER_PROFILE_KEY,
  serializeSellerProfile,
  type BankAccount,
  type SellerProfile,
} from '@/core/seller-profile';
import { useEntitlement, useSellerProfile, useServices } from '@/core/services';
import { ACCOUNT_NUMBER_PATTERN } from '@/core/vietqr';
import { useTheme } from '@/theme';

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const LOCK = { ios: 'lock.fill', android: 'lock' } as const;
const CHEVRON_DOWN = { ios: 'chevron.down', android: 'expand_more' } as const;

/** Báo giá mẫu theo mockup 15, để xem hồ sơ in ra thế nào trước khi có module Báo giá. */
export function sampleDocument(now: number): BusinessDocument {
  return {
    kind: 'quote',
    number: '0001',
    issuedAt: now,
    customer: t('document.sample.customer'),
    lines: [
      { name: t('document.sample.line1'), quantity: 2, amount: 300000 },
      { name: t('document.sample.line2'), quantity: 1, amount: 350000 },
      { name: t('document.sample.line3'), quantity: 1, amount: 180000 },
    ],
    adjustments: [{ label: t('document.sample.discount'), amount: -30000 }],
    note: t('document.sample.note'),
  };
}

type Field = { label: string; testID: string } & Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'keyboardType' | 'autoCapitalize' | 'maxLength' | 'onBlur'>;

function FieldRow({ label, testID, ...input }: Field) {
  const theme = useTheme();
  return (
    <View style={{ minHeight: theme.size.twoLineRowMinHeight, justifyContent: 'center', gap: theme.space.xxs, paddingVertical: theme.space.sm }}>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        placeholderTextColor={theme.colors.textTertiary}
        selectionColor={theme.colors.primary}
        style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
        {...input}
      />
    </View>
  );
}

/**
 * Hồ sơ người bán (US-15): tên, số điện thoại, địa chỉ, logo và tài khoản nhận tiền in trên chứng từ PDF.
 * Nhập một lần, chỉ lưu trên máy (AC 5).
 */
export function SellerProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { documents, entitlements, notices, now, paywall, preferences } = useServices();
  const saved = useSellerProfile();
  const branding = useEntitlement('documentBranding');
  const [draft, setDraft] = useState<SellerProfile>(() => saved ?? emptySellerProfile);
  const [bank, setBank] = useState<BankAccount>(() => saved?.bank ?? { bin: '', accountNumber: '', accountName: '' });
  const [choosingBank, setChoosingBank] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<SellerProfile>) => setDraft((current) => ({ ...current, ...patch }));
  const updateBank = (patch: Partial<BankAccount>) => {
    setBank((current) => ({ ...current, ...patch }));
    setError(null);
  };
  const chosenBank = findBank(bank.bin);
  const bankStarted = bank.bin !== '' || bank.accountNumber.trim() !== '' || bank.accountName.trim() !== '';

  /** Lưu hồ sơ; tài khoản nhập dở thì báo và không lưu. */
  const save = (): boolean => {
    const account = { bin: bank.bin, accountNumber: bank.accountNumber.trim(), accountName: normalizeAccountName(bank.accountName).trim() };
    if (bankStarted && !isBankAccountValid(account)) {
      setError(account.accountNumber !== '' && !ACCOUNT_NUMBER_PATTERN.test(account.accountNumber) ? t('sellerProfile.accountInvalid') : t('sellerProfile.bankIncomplete'));
      return false;
    }
    preferences.set(SELLER_PROFILE_KEY, serializeSellerProfile({ ...draft, bank: bankStarted ? account : null }));
    return true;
  };

  const saveAndClose = () => {
    if (!save()) return;
    notices.show('sellerProfile.saved');
    if (router.canGoBack()) router.back();
  };

  const preview = () => {
    if (save()) router.push({ pathname: '/document', params: toDocumentParams(sampleDocument(now())) });
  };

  const chooseLogo = async () => {
    const logo = await documents.pickLogo().catch(() => null);
    if (logo) update({ logo });
  };

  const unlockLogo = () => {
    paywall.hold({ canResume: () => entitlements.has('documentBranding'), resume: () => void chooseLogo() });
    router.push(paywallHref('document-branding'));
  };

  const action = { minHeight: theme.size.touchMin, justifyContent: 'center' as const, paddingHorizontal: theme.space.xs };
  const rowStyle = [styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm + 2, paddingVertical: theme.space.sm }];

  return (
    <View testID="seller-profile-screen" style={styles.grow}>
      <ScrollView
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.lg }}
      >
        <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('sellerProfile.lead')}</Text>

        <GroupLabel style={{ marginTop: theme.space.lg, marginBottom: theme.space.sm }}>{t('sellerProfile.shopGroup')}</GroupLabel>
        <GlassCard separated>
          <FieldRow
            testID="seller-name"
            label={t('sellerProfile.name')}
            placeholder={t('sellerProfile.namePlaceholder')}
            value={draft.name}
            onChangeText={(name) => update({ name })}
            maxLength={60}
          />
          <FieldRow
            testID="seller-phone"
            label={t('sellerProfile.phone')}
            placeholder={t('sellerProfile.phonePlaceholder')}
            value={draft.phone}
            onChangeText={(phone) => update({ phone })}
            keyboardType="phone-pad"
            maxLength={20}
          />
          <FieldRow
            testID="seller-address"
            label={t('sellerProfile.address')}
            placeholder={t('sellerProfile.addressPlaceholder')}
            value={draft.address}
            onChangeText={(address) => update({ address })}
            maxLength={80}
          />
          {branding ? (
            <View style={rowStyle}>
              {draft.logo ? (
                <Image testID="seller-logo" accessibilityLabel={t('sellerProfile.logo')} source={{ uri: draft.logo }} style={{ width: theme.paper.logoSize, height: theme.paper.logoSize, borderRadius: theme.space.sm }} />
              ) : null}
              <Text style={[theme.type.rowTitle, styles.grow, { color: theme.colors.text }]}>{t('sellerProfile.logo')}</Text>
              {draft.logo ? (
                <Pressable testID="seller-logo-remove" accessibilityRole="button" onPress={() => update({ logo: null })} style={action}>
                  <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t('sellerProfile.logoRemove')}</Text>
                </Pressable>
              ) : null}
              <Pressable testID="seller-logo-choose" accessibilityRole="button" onPress={() => void chooseLogo()} style={action}>
                <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t('sellerProfile.logoChoose')}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              testID="seller-logo-locked"
              accessibilityRole="button"
              accessibilityLabel={`${t('sellerProfile.logo')}. ${t('sellerProfile.logoLocked')}`}
              onPress={unlockLogo}
              android_ripple={{ color: theme.colors.primaryTint }}
              style={rowStyle}
            >
              <View style={[styles.grow, { gap: theme.space.xxs }]}>
                <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{t('sellerProfile.logo')}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('sellerProfile.logoLocked')}</Text>
              </View>
              <ModuleIcon icon={LOCK} color={theme.colors.goldText} size={16} />
            </Pressable>
          )}
        </GlassCard>

        <GroupLabel style={{ marginTop: theme.space.lg, marginBottom: theme.space.sm }}>{t('sellerProfile.bankGroup')}</GroupLabel>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginBottom: theme.space.sm }]}>{t('sellerProfile.bankHint')}</Text>
        <GlassCard separated>
          <Pressable
            testID="seller-bank"
            accessibilityRole="button"
            accessibilityState={{ expanded: choosingBank }}
            accessibilityLabel={`${t('sellerProfile.bank')}, ${chosenBank?.shortName ?? t('sellerProfile.bankChoose')}`}
            onPress={() => setChoosingBank((open) => !open)}
            android_ripple={{ color: theme.colors.primaryTint }}
            style={rowStyle}
          >
            <Text style={[theme.type.rowTitle, styles.grow, { color: theme.colors.text }]}>{t('sellerProfile.bank')}</Text>
            <Text style={[theme.type.body, { color: chosenBank ? theme.colors.text : theme.colors.textSecondary }]}>{chosenBank?.shortName ?? t('sellerProfile.bankChoose')}</Text>
            <ModuleIcon icon={CHEVRON_DOWN} color={theme.colors.textTertiary} size={18} />
          </Pressable>
          {choosingBank ? (
            <View testID="seller-bank-list">
              {banks.map((item) => {
                const selected = item.bin === bank.bin;
                return (
                  <Pressable
                    key={item.bin}
                    testID={`seller-bank-${item.bin}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      updateBank({ bin: item.bin });
                      setChoosingBank(false);
                    }}
                    android_ripple={{ color: theme.colors.primaryTint }}
                    style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm, paddingLeft: theme.space.md }]}
                  >
                    <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{item.shortName}</Text>
                    {selected ? <ModuleIcon icon={CHECK} color={theme.colors.primary} size={18} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <FieldRow
            testID="seller-account-number"
            label={t('sellerProfile.accountNumber')}
            placeholder={t('sellerProfile.accountNumberPlaceholder')}
            value={bank.accountNumber}
            onChangeText={(accountNumber) => updateBank({ accountNumber: accountNumber.replace(/\s/g, '') })}
            keyboardType="number-pad"
            autoCapitalize="characters"
            maxLength={19}
          />
          <FieldRow
            testID="seller-account-name"
            label={t('sellerProfile.accountName')}
            placeholder={t('sellerProfile.accountNamePlaceholder')}
            value={bank.accountName}
            onChangeText={(accountName) => updateBank({ accountName })}
            onBlur={() => updateBank({ accountName: normalizeAccountName(bank.accountName).trim() })}
            autoCapitalize="characters"
            maxLength={50}
          />
        </GlassCard>
        {bankStarted ? (
          <Pressable
            testID="seller-bank-remove"
            accessibilityRole="button"
            onPress={() => updateBank({ bin: '', accountNumber: '', accountName: '' })}
            style={[action, { alignSelf: 'flex-start', marginTop: theme.space.xs }]}
          >
            <Text style={[theme.type.bodyStrong, { color: theme.colors.negative }]}>{t('sellerProfile.removeBank')}</Text>
          </Pressable>
        ) : null}
        {error ? (
          <Text testID="seller-error" accessibilityLiveRegion="polite" style={[theme.type.body, { color: theme.colors.negative, marginTop: theme.space.sm }]}>
            {error}
          </Text>
        ) : null}
      </ScrollView>
      <View style={[styles.row, { gap: theme.space.sm, paddingHorizontal: theme.space.xl, paddingTop: theme.space.sm, paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md) }]}>
        <Button testID="seller-preview" variant="outline" label={t('sellerProfile.preview')} onPress={preview} style={styles.grow} />
        <Button testID="seller-save" variant="primary" label={t('sellerProfile.save')} onPress={saveAndClose} style={styles.grow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  input: { paddingVertical: 0, paddingHorizontal: 0 },
});
