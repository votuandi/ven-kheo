// Nhắc lịch bằng thông báo trên máy (US-17, AC 6): hệ điều hành giữ lịch và tự hiện thông báo đúng ngày, kể cả
// khi app không mở hay máy vừa khởi động lại. Không dùng thông báo đẩy, không gửi gì ra ngoài.
// Màn hình chỉ gọi lớp này; test truyền bản giả qua ServicesProvider.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export type MonthlyReminder = {
  /** Ngày trong tháng, 1–28 để tháng nào cũng có. */
  day: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
};

export type ReminderOutcome = 'scheduled' | 'denied';

export interface Reminders {
  /** Đặt nhắc hàng tháng dưới mã `id`, thay lịch cũ cùng mã. Người dùng không cho phép thông báo thì trả `denied`. */
  scheduleMonthly(id: string, reminder: MonthlyReminder): Promise<ReminderOutcome>;
  cancel(id: string): Promise<void>;
}

/** Kênh thông báo trên Android cho các lời nhắc. */
export const REMINDER_CHANNEL = 'reminders';

/** Lịch hàng tháng theo đúng ngày, giờ đã đặt; báo lỗi khi ngày giờ không hợp lệ. */
export function monthlyTrigger({ day, hour, minute }: Pick<MonthlyReminder, 'day' | 'hour' | 'minute'>): Notifications.MonthlyTriggerInput {
  const valid = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
  if (!valid(day, 1, 28) || !valid(hour, 0, 23) || !valid(minute, 0, 59)) throw new Error(`Lịch nhắc không hợp lệ: ngày ${day}, ${hour}:${minute}`);
  return { type: Notifications.SchedulableTriggerInputTypes.MONTHLY, day, hour, minute, channelId: REMINDER_CHANNEL };
}

let handlerSet = false;

export const nativeReminders: Reminders = {
  async scheduleMonthly(id, reminder) {
    if (!handlerSet) {
      // App đang mở vẫn hiện lời nhắc.
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      handlerSet = true;
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: reminder.title, importance: AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (!permission.granted) return 'denied';
    await Notifications.cancelScheduledNotificationAsync(id);
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: reminder.title, body: reminder.body },
      trigger: monthlyTrigger(reminder),
    });
    return 'scheduled';
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

/** Lời nhắc trong bộ nhớ, cho test: ghi lại lịch đang đặt. */
export function createMemoryReminders(allowed = true): Reminders & { scheduled: Map<string, MonthlyReminder> } {
  const scheduled = new Map<string, MonthlyReminder>();
  return {
    scheduled,
    async scheduleMonthly(id, reminder) {
      if (!allowed) return 'denied';
      monthlyTrigger(reminder);
      scheduled.set(id, reminder);
      return 'scheduled';
    },
    async cancel(id) {
      scheduled.delete(id);
    },
  };
}
