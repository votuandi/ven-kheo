import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { shiftPayFactorsOf } from '@/core/fee-table';
import type { ModuleScreenProps } from '@/core/module-registry';
import { useFeeState, usePreference, useServices } from '@/core/services';

import { monthData, monthOf, monthPay, readMonths, readTerms, setTermsFrom, termsFor } from './ledger';
import { MonthView } from './month';
import { MONTHS_KEY, TERMS_KEY } from './schema';
import { SlipView } from './slip';
import { initialTerms, TermsView } from './terms';

type View = 'month' | 'terms' | 'slip';

/** Màn Lương ca (US-20): chưa thiết lập lương thì vào thiết lập; có rồi thì mở lịch tháng hiện tại. */
export function LuongCaScreen(_props: ModuleScreenProps) {
  const { now, preferences } = useServices();
  const { sample: _sample, ...defaults } = shiftPayFactorsOf(useFeeState().table);
  const entries = readTerms(usePreference(TERMS_KEY), defaults);
  const months = readMonths(usePreference(MONTHS_KEY));
  const [today] = useState(() => monthOf(now()));
  const [month, setMonth] = useState(today);
  const [view, setView] = useState<View>('month');
  const terms = termsFor(entries, month);

  // Nút Back của Android: từ màn hệ số hay phiếu lương thì về lịch tháng, không thoát module.
  useEffect(() => {
    if (view === 'month' || terms === null) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setView('month');
      return true;
    });
    return () => subscription.remove();
  }, [view, terms]);

  if (terms === null || view === 'terms') {
    return (
      <TermsView
        key={month}
        month={month}
        current={terms ?? initialTerms(defaults)}
        defaults={defaults}
        firstRun={terms === null}
        onSave={(next) => {
          preferences.set(TERMS_KEY, setTermsFrom(readTerms(preferences.get(TERMS_KEY), defaults), month, next));
          setView('month');
        }}
        onCancel={() => setView('month')}
      />
    );
  }

  const result = monthPay(terms, monthData(months, month));
  if (view === 'slip' && result.pay.status === 'ok') {
    return <SlipView month={month} expected={result.pay} onDone={() => setView('month')} />;
  }

  return (
    <MonthView month={month} today={today} terms={terms} onChangeMonth={setMonth} onOpenTerms={() => setView('terms')} onOpenSlip={() => setView('slip')} />
  );
}
