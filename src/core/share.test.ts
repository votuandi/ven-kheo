import { formatSignedMoney } from '@/core/money';
import { formatShareDate, fromShareParams, hasCostLine, hideCost, toShareParams, type ShareContent, type ShareLine } from '@/core/share';

const money = (key: string, label: string, amount: number, group?: ShareLine['group']): ShareLine => ({
  key,
  label,
  value: formatSignedMoney(amount),
  amount,
  group,
});

// Ví dụ mockup 09: giá vốn 70.000 đ và đóng gói 3.000 đ gộp thành "Chi phí khác −73.000 đ".
const lines: ShareLine[] = [
  money('price', 'Giá bán', 150000),
  money('cost', 'Giá vốn', -70000, 'cost'),
  money('fee', 'Phí sàn', -18000),
  money('voucher', 'Voucher shop chịu', -10000),
  money('ads', 'Quảng cáo', -12000),
  money('packaging', 'Đóng gói', -3000, 'other'),
];

const sum = (list: readonly ShareLine[]) => list.reduce((total, line) => total + (line.amount ?? 0), 0);

describe('hideCost (US-09, AC 4)', () => {
  it('bỏ dòng giá vốn, gộp vào "Chi phí khác" như mockup', () => {
    const hidden = hideCost(lines, 'Chi phí khác');
    expect(hidden.map((line) => [line.label, line.value])).toEqual([
      ['Giá bán', '+150.000 đ'],
      ['Phí sàn', '−18.000 đ'],
      ['Voucher shop chịu', '−10.000 đ'],
      ['Quảng cáo', '−12.000 đ'],
      ['Chi phí khác', '−73.000 đ'],
    ]);
    expect(hidden.some((line) => line.label === 'Giá vốn')).toBe(false);
  });

  it('không có dòng giá vốn thì giữ nguyên', () => {
    const plain = [money('price', 'Giá bán', 1000)];
    expect(hasCostLine(plain)).toBe(false);
    expect(hideCost(plain, 'Chi phí khác')).toBe(plain);
  });

  it('bất biến: tổng các dòng (tổng chi phí và lãi) không đổi khi ẩn giá vốn', () => {
    // Sinh ngẫu nhiên có hạt cố định để test lặp lại được.
    let seed = 9;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed;
    };
    const groups: ShareLine['group'][] = [undefined, 'cost', 'other'];
    for (let round = 0; round < 200; round += 1) {
      const count = next() % 8;
      const list = [money('cost', 'Giá vốn', -(next() % 1_000_000_000), 'cost')];
      for (let i = 0; i < count; i += 1) list.push(money(`l${i}`, `Dòng ${i}`, (next() % 2_000_000_001) - 1_000_000_000, groups[next() % 3]));
      const hidden = hideCost(list, 'Chi phí khác');
      expect(sum(hidden)).toBe(sum(list));
      expect(hidden.filter((line) => line.group !== undefined)).toEqual([]);
      expect(hidden.filter((line) => line.key === 'other-costs')).toHaveLength(1);
    }
  });
});

describe('tham số màn chia sẻ', () => {
  const content: ShareContent = {
    moduleId: 'lai-san',
    title: 'Áo thun cổ tròn',
    context: 'TikTok Shop',
    headline: { label: 'Lãi thật mỗi đơn', value: '+37.000 đ', loss: false, secondary: { label: 'Biên lãi', value: '24,7%' } },
    lines,
  };

  it('đọc lại đúng nội dung đã gửi', () => {
    expect(fromShareParams(toShareParams(content))).toEqual(content);
  });

  it('sai dạng thì trả null', () => {
    expect(fromShareParams({})).toBeNull();
    expect(fromShareParams({ content: '{' })).toBeNull();
    expect(fromShareParams({ content: JSON.stringify({ ...content, lines: [{ key: 'a', label: 'b', value: 'c', group: 'cost' }] }) })).toBeNull();
    expect(fromShareParams({ content: JSON.stringify({ ...content, headline: { label: 'x' } }) })).toBeNull();
  });
});

it('ngày tính dạng dd/mm/yyyy', () => {
  expect(formatShareDate(new Date(2026, 10, 11, 9, 30).getTime())).toBe('11/11/2026');
  expect(formatShareDate(new Date(2027, 0, 5).getTime())).toBe('05/01/2027');
});
