import { useState } from 'react';

import type { ModuleScreenProps } from '@/core/module-registry';
import { usePreference, useServices } from '@/core/services';

import { monthOf, readSetup } from './ledger';
import { MonthView } from './month';
import { SETUP_KEY } from './schema';
import { SetupView } from './setup';

/** Màn Chủ trọ (US-17): chưa có phòng thì vào thiết lập; có rồi thì mở tháng hiện tại. */
export function ChuTroScreen(_props: ModuleScreenProps) {
  const { now } = useServices();
  const hasRooms = readSetup(usePreference(SETUP_KEY)).rooms.length > 0;
  // Lần đầu ở lại màn thiết lập đến khi bấm Xong, kể cả sau khi thêm phòng đầu tiên.
  const [editing, setEditing] = useState(() => !hasRooms);
  const [month] = useState(() => monthOf(now()));
  if (!hasRooms || editing) return <SetupView onDone={() => setEditing(false)} />;
  return <MonthView initialMonth={month} onOpenSetup={() => setEditing(true)} />;
}
