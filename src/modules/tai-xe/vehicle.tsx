// "Xe của tôi" của Tài xế công nghệ (US-22): thông số xe và các app gọi xe với mức chiết khấu nhập tay, app nhớ lại.
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import type { DriverDefaults } from '@/core/fee-table';
import { t } from '@/core/i18n';
import { formatDecimal, formatNumber, formatRateInput, parseDecimalInput, parseMoney, parseRateInput } from '@/core/money';
import { useTheme } from '@/theme';

import { nextAppId } from './ledger';
import type { RideApp, Vehicle } from './schema';

type AppForm = { id: string; name: string; rate: string };
type Form = { liters: string; fuelPrice: string; costPerKm: string; apps: AppForm[] };

const moneyText = (value: number) => (value === 0 ? '' : formatNumber(value));

function toForm(vehicle: Vehicle, apps: readonly RideApp[]): Form {
  return {
    liters: vehicle.litersPer100Km === 0 ? '' : formatDecimal(vehicle.litersPer100Km),
    fuelPrice: moneyText(vehicle.fuelPrice),
    costPerKm: moneyText(vehicle.costPerKm),
    apps: apps.map((app) => ({ id: app.id, name: app.name, rate: formatRateInput(app.commissionRate) })),
  };
}

type Props = {
  vehicle: Vehicle;
  apps: readonly RideApp[];
  defaults: DriverDefaults;
  /** Mã app ngày cũ còn dùng, để app mới không trùng. */
  usedIds: readonly string[];
  onSave: (vehicle: Vehicle, apps: RideApp[]) => void;
  onCancel: () => void;
};

export function VehicleView({ vehicle, apps, defaults, usedIds, onSave, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState(() => toForm(vehicle, apps));
  const [adding, setAdding] = useState(false);
  const set = (key: Exclude<keyof Form, 'apps'>) => (text: string) => setForm((prev) => ({ ...prev, [key]: text }));
  const setRate = (id: string, rate: string) => setForm((prev) => ({ ...prev, apps: prev.apps.map((app) => (app.id === id ? { ...app, rate } : app)) }));
  const remove = (id: string) => setForm((prev) => ({ ...prev, apps: prev.apps.filter((app) => app.id !== id) }));

  const save = () =>
    onSave(
      {
        litersPer100Km: parseDecimalInput(form.liters) ?? 0,
        fuelPrice: parseMoney(form.fuelPrice) ?? 0,
        costPerKm: parseMoney(form.costPerKm) ?? 0,
      },
      // Ô chiết khấu bỏ trống là 0%.
      form.apps.map((app) => ({ id: app.id, name: app.name, commissionRate: parseRateInput(app.rate) ?? 0 })),
    );

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        testID="tai-xe-vehicle"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl, gap: theme.space.md }}
      >
        <View style={{ gap: theme.space.xxs }}>
          <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {t('modules.tai-xe.vehicle.title')}
          </Text>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.vehicle.intro')}</Text>
        </View>

        <GroupLabel>{t('modules.tai-xe.vehicle.carGroup')}</GroupLabel>
        <GlassCard separated>
          <MoneyInputRow
            testID="tai-xe-liters"
            kind="decimal"
            label={t('modules.tai-xe.vehicle.liters')}
            value={form.liters}
            onChangeText={set('liters')}
            unit={t('modules.tai-xe.vehicle.litersUnit')}
          />
          <MoneyInputRow
            testID="tai-xe-fuel-price"
            label={t('modules.tai-xe.vehicle.fuelPrice')}
            value={form.fuelPrice}
            onChangeText={set('fuelPrice')}
            unit={t('modules.tai-xe.vehicle.fuelPriceUnit')}
          />
          <MoneyInputRow
            testID="tai-xe-cost-per-km"
            label={t('modules.tai-xe.vehicle.costPerKm')}
            caption={t('modules.tai-xe.vehicle.costPerKmCaption')}
            value={form.costPerKm}
            onChangeText={set('costPerKm')}
            unit={t('modules.tai-xe.vehicle.costPerKmUnit')}
          />
        </GlassCard>

        <GroupLabel>{t('modules.tai-xe.vehicle.appsGroup')}</GroupLabel>
        <GlassCard separated testID="tai-xe-apps">
          {form.apps.map((app) => (
            <View key={app.id} style={[styles.row, { gap: theme.space.xs }]}>
              <View style={styles.grow}>
                <MoneyInputRow
                  testID={`tai-xe-rate-${app.id}`}
                  kind="percent"
                  label={app.name}
                  value={app.rate}
                  onChangeText={(text) => setRate(app.id, text)}
                  unit={t('modules.tai-xe.vehicle.rateUnit')}
                />
              </View>
              {form.apps.length > 1 ? (
                <Pressable
                  testID={`tai-xe-remove-${app.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('modules.tai-xe.vehicle.remove', { name: app.name })}
                  onPress={() => remove(app.id)}
                  hitSlop={theme.space.xs}
                  style={[styles.center, { width: theme.size.touchMin, height: theme.size.touchMin }]}
                >
                  <SymbolView name={{ ios: 'minus.circle', android: 'remove_circle_outline' }} tintColor={theme.colors.textSecondary} size={20} accessible={false} />
                </Pressable>
              ) : null}
            </View>
          ))}
          <Pressable testID="tai-xe-add-app" accessibilityRole="button" onPress={() => setAdding(true)} style={[styles.row, { minHeight: theme.size.touchMin }]}>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.tai-xe.vehicle.addApp')}</Text>
          </Pressable>
        </GlassCard>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.vehicle.appsNote')}</Text>
        {defaults.sample ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.vehicle.sampleNote')}</Text> : null}

        <Button testID="tai-xe-vehicle-save" label={t('modules.tai-xe.vehicle.save')} onPress={save} />
        <Button testID="tai-xe-vehicle-cancel" variant="outline" label={t('modules.tai-xe.vehicle.cancel')} onPress={onCancel} />
      </ScrollView>

      <NameSheet
        testID="tai-xe-add-sheet"
        visible={adding}
        title={t('modules.tai-xe.vehicle.addTitle')}
        initialName=""
        onClose={() => setAdding(false)}
        actions={[
          {
            key: 'add',
            label: t('modules.tai-xe.vehicle.add'),
            variant: 'primary',
            onPress: (name) => {
              setForm((prev) => {
                const id = nextAppId([...prev.apps.map((app) => app.id), ...usedIds]);
                return { ...prev, apps: [...prev.apps, { id, name, rate: formatRateInput(defaults.commissionRate) }] };
              });
              setAdding(false);
            },
          },
        ]}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
