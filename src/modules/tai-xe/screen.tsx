import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { driverDefaultsOf } from '@/core/fee-table';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { useFeeState, usePreference, useServices } from '@/core/services';

import { DayView } from './day';
import { appIdsOf, dayOf, defaultVehicle, readApps, readDays, readVehicle } from './ledger';
import { APPS_KEY, DAYS_KEY, VEHICLE_KEY } from './schema';
import { VehicleView } from './vehicle';

/** Màn Tài xế công nghệ (US-22): mở ngày hôm nay; "Xe của tôi" sửa thông số xe và mức chiết khấu từng app. */
export function TaiXeScreen(_props: ModuleScreenProps) {
  const { now, preferences } = useServices();
  const defaults = driverDefaultsOf(useFeeState().table);
  const vehicle = readVehicle(usePreference(VEHICLE_KEY), defaultVehicle(defaults));
  const apps = readApps(usePreference(APPS_KEY), t('modules.tai-xe.vehicle.firstApp'), defaults.commissionRate);
  const days = readDays(usePreference(DAYS_KEY), vehicle);
  const [today] = useState(() => dayOf(now()));
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState(false);

  // Nút Back của Android: từ "Xe của tôi" thì về ngày đang xem, không thoát module.
  useEffect(() => {
    if (!editing) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setEditing(false);
      return true;
    });
    return () => subscription.remove();
  }, [editing]);

  if (editing) {
    return (
      <VehicleView
        vehicle={vehicle}
        apps={apps}
        defaults={defaults}
        usedIds={appIdsOf(days)}
        onSave={(nextVehicle, nextApps) => {
          preferences.set(VEHICLE_KEY, nextVehicle);
          preferences.set(APPS_KEY, nextApps);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return <DayView key={day} day={day} today={today} apps={apps} vehicle={vehicle} days={days} onChangeDay={setDay} onOpenVehicle={() => setEditing(true)} />;
}
