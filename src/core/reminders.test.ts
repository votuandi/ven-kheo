import * as Notifications from 'expo-notifications';

import { dateTrigger, monthlyTrigger, nativeReminders, REMINDER_CHANNEL } from './reminders';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { MONTHLY: 'monthly', DATE: 'date' },
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));

const mocked = jest.mocked(Notifications);
const REMINDER = { day: 5, hour: 8, minute: 0, title: 'Đến ngày chốt số', body: 'Mở Chủ trọ' };

beforeEach(() => jest.clearAllMocks());

describe('monthlyTrigger', () => {
  it('lịch hàng tháng đúng ngày giờ đã đặt, trên kênh nhắc', () => {
    expect(monthlyTrigger({ day: 5, hour: 8, minute: 0 })).toEqual({ type: 'monthly', day: 5, hour: 8, minute: 0, channelId: REMINDER_CHANNEL });
  });

  it('từ chối ngày không có ở mọi tháng hoặc giờ sai', () => {
    expect(() => monthlyTrigger({ day: 31, hour: 8, minute: 0 })).toThrow();
    expect(() => monthlyTrigger({ day: 0, hour: 8, minute: 0 })).toThrow();
    expect(() => monthlyTrigger({ day: 5, hour: 24, minute: 0 })).toThrow();
  });
});

describe('nativeReminders', () => {
  it('AC6: giao lịch cho hệ điều hành dưới một mã, thay lịch cũ cùng mã', async () => {
    await expect(nativeReminders.scheduleMonthly('chu-tro.reminder', REMINDER)).resolves.toBe('scheduled');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('chu-tro.reminder');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'chu-tro.reminder',
      content: { title: REMINDER.title, body: REMINDER.body },
      trigger: { type: 'monthly', day: 5, hour: 8, minute: 0, channelId: REMINDER_CHANNEL },
    });
  });

  it('chưa có quyền thì hỏi; người dùng từ chối thì không đặt lịch', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false } as Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>);
    mocked.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as Awaited<ReturnType<typeof Notifications.requestPermissionsAsync>>);
    await expect(nativeReminders.scheduleMonthly('chu-tro.reminder', REMINDER)).resolves.toBe('denied');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('tắt nhắc thì hủy lịch', async () => {
    await nativeReminders.cancel('chu-tro.reminder');
    expect(mocked.cancelScheduledNotificationAsync).toHaveBeenCalledWith('chu-tro.reminder');
  });

  it('đặt nhắc một lần đúng ngày giờ với scheduleAt', async () => {
    const at = new Date(2026, 11, 20, 9, 30).getTime();
    expect(dateTrigger(at)).toEqual({ type: 'date', date: new Date(at), channelId: REMINDER_CHANNEL });
    await expect(
      nativeReminders.scheduleAt('so-no:e1', { at, title: 'Nhắc đòi nợ · Chị Lan', body: 'Đến hẹn đòi 300.000 đ.' }),
    ).resolves.toBe('scheduled');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'so-no:e1',
      content: { title: 'Nhắc đòi nợ · Chị Lan', body: 'Đến hẹn đòi 300.000 đ.' },
      trigger: { type: 'date', date: new Date(at), channelId: REMINDER_CHANNEL },
    });
  });
});
