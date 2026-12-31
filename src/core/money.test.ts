import { formatCompactMoney, formatDecimal, formatDecimalTyping, formatQuantity, QUANTITY_INPUT, formatRatio, parseDecimalInput, formatMoney, formatMoneyInput, formatRateInput, formatRateTyping, formatSignedMoney, formatNumber, formatPercent, parseMoney, parseMoneyOrZero, parseRateInput, percentOneDecimal, roundMoney } from '@/core/money';

describe('formatMoney', () => {
  it.each([
    [0, '0 đ'],
    [999, '999 đ'],
    [1000, '1.000 đ'],
    [150000, '150.000 đ'],
    [1234567890, '1.234.567.890 đ'],
    [-37000, '-37.000 đ'],
  ])('%p → %p', (value, text) => {
    expect(formatMoney(value)).toBe(text);
  });

  it('không hiện "-0"', () => {
    expect(formatMoney(-0)).toBe('0 đ');
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 2])(
    'từ chối giá trị không phải số nguyên đồng an toàn: %p',
    (value) => {
      expect(() => formatMoney(value)).toThrow(RangeError);
    },
  );

  it('formatNumber bỏ chữ đ', () => {
    expect(formatNumber(150000)).toBe('150.000');
  });
});

describe('formatSignedMoney', () => {
  it('lãi có dấu cộng, lỗ có dấu trừ thật, không lãi không dấu', () => {
    expect(formatSignedMoney(37000)).toBe('+37.000 đ');
    expect(formatSignedMoney(-4000)).toBe('\u22124.000 đ');
    expect(formatSignedMoney(0)).toBe('0 đ');
    expect(formatSignedMoney(-0)).toBe('0 đ');
  });

  it('từ chối số không phải tiền đồng', () => {
    expect(() => formatSignedMoney(1.5)).toThrow();
  });
});

describe('parseMoney', () => {
  it.each([
    ['150000', 150000],
    ['150.000', 150000],
    ['150.000 đ', 150000],
    ['150.000đ', 150000],
    [' 1 500 000 ', 1500000],
    ['007', 7],
    ['-37.000 đ', -37000],
    ['0', 0],
  ])('%p → %p', (text, value) => {
    expect(parseMoney(text)).toBe(value);
  });

  it.each(['', '   ', 'đ'])('bỏ trống %p là null', (text) => {
    expect(parseMoney(text)).toBeNull();
  });

  it.each(['abc', '1,5', '12a', '--5', '5-', '1.5.0.0.0.0.0.0.0.0.0.0.0.0.0.0'])('chuỗi không hợp lệ %p là null', (text) => {
    expect(parseMoney(text)).toBeNull();
  });

  it('parseMoneyOrZero coi bỏ trống là 0, giữ nguyên số đã gõ', () => {
    expect(parseMoneyOrZero('')).toBe(0);
    expect(parseMoneyOrZero('abc')).toBe(0);
    expect(parseMoneyOrZero('12.000')).toBe(12000);
  });
});

describe('formatMoneyInput', () => {
  it.each([
    ['', ''],
    ['1', '1'],
    ['1500', '1.500'],
    ['150.0000', '1.500.000'],
    ['0012', '12'],
    ['000', '0'],
    ['12a3', '123'],
  ])('%p → %p', (text, shown) => {
    expect(formatMoneyInput(text)).toBe(shown);
  });
});

describe('roundMoney', () => {
  // Các quy tắc trong spec/test-vectors.json: US-04 lên 1.000 đ, US-07 gần nhất 1.000 đ,
  // US-13 lên 100 đ, US-20 xuống 100 đ.
  it.each([
    [148351.6, 1000, 'up', 149000],
    [149000, 1000, 'up', 149000],
    [62500.4, 1000, 'nearest', 63000],
    [62499.9, 1000, 'nearest', 62000],
    [62500, 1000, 'nearest', 63000],
    [7333.33, 100, 'up', 7400],
    [31250.99, 100, 'down', 31200],
    [-1250, 1000, 'nearest', -1000],
    [-1500, 1000, 'nearest', -2000],
    [-1200, 1000, 'up', -1000],
    [-1200, 1000, 'down', -2000],
    [37.5, 1, 'nearest', 38],
  ] as const)('%p, bội %p, %p → %p', (value, step, mode, expected) => {
    expect(roundMoney(value, { step, mode })).toBe(expected);
  });

  it('không lệch vì sai số số thực', () => {
    // 150000 * 0.04 = 6000.000000000001 trong số thực; làm tròn lên không được ra 7.000.
    expect(roundMoney(150000 * 0.04, { step: 1000, mode: 'up' })).toBe(6000);
    // 0.1 * 3 * 10000 = 3000.0000000000005.
    expect(roundMoney(0.1 * 3 * 10000, { step: 100, mode: 'up' })).toBe(3000);
    // 1.15 * 100 = 114.99999999999999; làm tròn xuống phải ra 115.
    expect(roundMoney(1.15 * 100, { step: 1, mode: 'down' })).toBe(115);
  });

  it('mặc định làm tròn gần nhất đến 1 đ', () => {
    expect(roundMoney(1234.5)).toBe(1235);
    expect(roundMoney(1234.4)).toBe(1234);
  });

  it.each([0, -100, 1.5, Number.NaN])('từ chối bội số %p', (step) => {
    expect(() => roundMoney(1000, { step, mode: 'up' })).toThrow(RangeError);
  });

  it('từ chối giá trị không hữu hạn', () => {
    expect(() => roundMoney(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatPercent', () => {
  it.each([
    [37000 / 150000, '24,7%'],
    [0.1, '10%'],
    [0, '0%'],
    [-0.0123, '-1,2%'],
    [-0.0001, '0%'],
    [1.2345, '123,5%'],
  ])('%p → %p', (rate, text) => {
    expect(formatPercent(rate)).toBe(text);
  });
});

// Bất biến trên dãy giả ngẫu nhiên cố định, để lỗi tái hiện được.
function* samples(count: number, seed = 20261127): Generator<number> {
  let state = seed;
  for (let i = 0; i < count; i += 1) {
    state = (state * 48271) % 2147483647;
    const magnitude = 10 ** (state % 13);
    yield ((state % 2 === 0 ? 1 : -1) * (state * 7919)) % magnitude + (state % 1000) / 1000;
  }
}

describe('bất biến', () => {
  it('phân tích lại chuỗi đã định dạng ra đúng số ban đầu', () => {
    const edges = [0, 1, -1, 999, 1000, -1000, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER];
    for (const value of [...edges, ...[...samples(500)].map(Math.trunc)]) {
      expect(parseMoney(formatMoney(value))).toBe(value === 0 ? 0 : value);
      expect(parseMoney(formatNumber(value))).toBe(value === 0 ? 0 : value);
      expect(formatMoney(value)).toMatch(/^-?\d{1,3}(\.\d{3})* đ$/);
    }
  });

  it('kết quả làm tròn là số nguyên, là bội số và nằm đúng phía', () => {
    for (const value of samples(500)) {
      for (const step of [1, 100, 1000]) {
        const up = roundMoney(value, { step, mode: 'up' });
        const down = roundMoney(value, { step, mode: 'down' });
        const nearest = roundMoney(value, { step, mode: 'nearest' });
        for (const result of [up, down, nearest]) {
          expect(Number.isSafeInteger(result)).toBe(true);
          expect(Math.abs(result % step)).toBe(0);
        }
        expect(up).toBeGreaterThanOrEqual(value - 1e-6);
        expect(down).toBeLessThanOrEqual(value + 1e-6);
        expect(up - down).toBeLessThanOrEqual(step);
        expect(Math.abs(nearest - value)).toBeLessThanOrEqual(step / 2 + 1e-6);
      }
    }
  });

  it('định dạng khi gõ rồi phân tích giữ nguyên các chữ số đã gõ', () => {
    for (const value of [...samples(300)].map((n) => Math.abs(Math.trunc(n)))) {
      expect(parseMoney(formatMoneyInput(String(value)))).toBe(value);
    }
  });
});

describe('percentOneDecimal', () => {
  it.each([
    [37000, 150000, 24.7],
    [62000, 150000, 41.3],
    [-6800, 30000, -22.7],
    [1, 2000, 0.1],
    [-1, 2000, -0.1],
    [1, 3000, 0],
    [150000, 150000, 100],
  ])('%p / %p → %p', (part, whole, percent) => {
    expect(percentOneDecimal(part, whole)).toBe(percent);
  });

  it('mẫu bằng 0 trả null', () => {
    expect(percentOneDecimal(5000, 0)).toBeNull();
  });

  it('không trả -0', () => {
    expect(Object.is(percentOneDecimal(-1, 3000), 0)).toBe(true);
  });

  it('từ chối giá trị không hữu hạn', () => {
    expect(() => percentOneDecimal(Number.NaN, 1)).toThrow(RangeError);
  });
});

describe('ô nhập phần trăm', () => {
  it('parseRateInput đọc số nguyên, dấu phẩy và dấu chấm thập phân', () => {
    expect(parseRateInput('4')).toBe(0.04);
    expect(parseRateInput('4,5')).toBe(0.045);
    expect(parseRateInput('4.5')).toBe(0.045);
    expect(parseRateInput('1,25%')).toBe(0.0125);
    expect(parseRateInput('0')).toBe(0);
    expect(parseRateInput('6,')).toBe(0.06);
  });

  it('parseRateInput trả null khi bỏ trống, sai dạng hoặc từ 100% trở lên', () => {
    for (const text of ['', ',5', 'abc', '100', '1,234', '-4']) expect(parseRateInput(text)).toBeNull();
  });

  it('formatRateInput bỏ số 0 thừa và dùng dấu phẩy', () => {
    expect(formatRateInput(0.04)).toBe('4');
    expect(formatRateInput(0.045)).toBe('4,5');
    expect(formatRateInput(0.0125)).toBe('1,25');
    expect(formatRateInput(0.07)).toBe('7');
    expect(formatRateInput(0)).toBe('0');
  });

  it('đọc lại chuỗi đã định dạng ra đúng tỷ lệ', () => {
    for (const rate of [0, 0.01, 0.04, 0.045, 0.06, 0.0125, 0.29, 0.9999]) {
      expect(parseRateInput(formatRateInput(rate))).toBe(rate);
    }
  });

  it('allowFull nhận đúng 100% nhưng không quá (mức giảm giá, US-05 AC 7)', () => {
    expect(parseRateInput('100', { allowFull: true })).toBe(1);
    expect(parseRateInput('100,0', { allowFull: true })).toBe(1);
    expect(parseRateInput('99,5', { allowFull: true })).toBe(0.995);
    for (const text of ['101', '150', '100,5', '1000']) expect(parseRateInput(text, { allowFull: true })).toBeNull();
    expect(formatRateTyping('150', { allowFull: true })).toBe('150');
    expect(formatRateTyping('1500', { allowFull: true })).toBe('150');
  });

  it('formatRateTyping giữ tối đa hai chữ số mỗi phần và một dấu phẩy', () => {
    expect(formatRateTyping('4.5')).toBe('4,5');
    expect(formatRateTyping('123')).toBe('12');
    expect(formatRateTyping('1,2,3')).toBe('1,23');
    expect(formatRateTyping('a6%')).toBe('6');
  });
});

describe('formatDecimal', () => {
  it('dấu phẩy thập phân, tối đa hai chữ số, bỏ số 0 thừa', () => {
    expect(formatDecimal(2.35)).toBe('2,35');
    expect(formatDecimal(1.1)).toBe('1,1');
    expect(formatDecimal(2)).toBe('2');
    expect(formatDecimal(1234.5)).toBe('1.234,5');
    expect(formatDecimal(0)).toBe('0');
  });
});

describe('formatRatio (US-06, AC 8)', () => {
  it('luôn hai chữ số thập phân, dấu phẩy', () => {
    expect(formatRatio(3.06)).toBe('3,06');
    expect(formatRatio(5.1)).toBe('5,10');
    expect(formatRatio(4)).toBe('4,00');
    expect(formatRatio(1234.5)).toBe('1.234,50');
    expect(formatRatio(3.0612)).toBe('3,06');
  });
});

describe('ô nhập số thập phân', () => {
  it('khi gõ chỉ giữ chữ số và một dấu phẩy, tối đa hai chữ số thập phân', () => {
    expect(formatDecimalTyping('4.0')).toBe('4,0');
    expect(formatDecimalTyping('4,567')).toBe('4,56');
    expect(formatDecimalTyping('12345')).toBe('123');
    expect(formatDecimalTyping('a4')).toBe('4');
  });

  it('đọc dấu phẩy hoặc dấu chấm, bỏ trống trả null', () => {
    expect(parseDecimalInput('4,0')).toBe(4);
    expect(parseDecimalInput('3.06')).toBe(3.06);
    expect(parseDecimalInput('')).toBeNull();
    expect(parseDecimalInput(',')).toBeNull();
  });
});

describe('ô nhập lượng (US-07)', () => {
  it('nhận tới sáu chữ số phần nguyên và ba chữ số thập phân', () => {
    expect(formatDecimalTyping('1000', QUANTITY_INPUT)).toBe('1000');
    expect(formatDecimalTyping('0.1256', QUANTITY_INPUT)).toBe('0,125');
    expect(parseDecimalInput('1000', QUANTITY_INPUT)).toBe(1000);
    expect(parseDecimalInput('0,125', QUANTITY_INPUT)).toBe(0.125);
    expect(parseDecimalInput('1234567', QUANTITY_INPUT)).toBeNull();
    expect(parseDecimalInput('1000')).toBeNull();
  });

  it('hiện lượng tối đa ba chữ số thập phân, dấu phẩy', () => {
    expect(formatQuantity(0.125)).toBe('0,125');
    expect(formatQuantity(200)).toBe('200');
    expect(formatQuantity(1.5)).toBe('1,5');
  });
});

describe('formatCompactMoney', () => {
  it.each([
    [0, '0'],
    [150000, '150.000'],
    [999999, '999.999'],
    [1000000, '1tr'],
    [1250000, '1,25tr'],
    [12345678, '12,35tr'],
    [999994999, '999,99tr'],
    [999995000, '1tỷ'],
    [2500000000, '2,5tỷ'],
  ])('%p → %p', (value, text) => {
    expect(formatCompactMoney(value)).toBe(text);
  });

  it('từ chối số âm và số lẻ', () => {
    expect(() => formatCompactMoney(-1)).toThrow(RangeError);
    expect(() => formatCompactMoney(1.5)).toThrow(RangeError);
  });
});
