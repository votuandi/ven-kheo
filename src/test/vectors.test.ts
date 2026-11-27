import specVectors from '../../spec/test-vectors.json';
import { assertVector, getVectors, runVectors, vectorCaseName, type VectorSource } from './vectors';

const fixture: VectorSource = {
  _readme: 'ghi chú',
  'US-99_cong': [
    { name: 'cộng hai số', input: { a: 1, b: 2 }, expected: { sum: 3 } },
    { input: { a: 0.1, b: 0.2 }, expected: { sum: 0.30000000000000004 } },
  ],
  'US-98_rong': [],
};

describe('getVectors', () => {
  it('trả về danh sách vector của khóa module', () => {
    expect(getVectors('US-99_cong', fixture)).toHaveLength(2);
  });

  it('báo lỗi khi khóa module không tồn tại', () => {
    expect(() => getVectors('US-97_khong_co', fixture)).toThrow(/US-97_khong_co/);
  });

  it('báo lỗi khi danh sách vector rỗng', () => {
    expect(() => getVectors('US-98_rong', fixture)).toThrow(/rỗng/);
  });

  it('không coi _readme là một module', () => {
    expect(() => getVectors('_readme', fixture)).toThrow();
  });

  it('đọc thẳng spec/test-vectors.json khi không truyền nguồn', () => {
    expect(getVectors('US-03_lai_san')).toEqual(specVectors['US-03_lai_san']);
  });
});

describe('vectorCaseName', () => {
  it('lấy tên từ name, không có thì dùng số thứ tự bắt đầu từ 1', () => {
    expect(vectorCaseName({ name: 'áo thun', input: {}, expected: {} }, 0)).toBe('áo thun');
    expect(vectorCaseName({ input: {}, expected: {} }, 1)).toBe('vector 2');
  });
});

describe('assertVector', () => {
  it('đạt khi mọi khóa expected khớp, kể cả khi kết quả có khóa thừa', () => {
    expect(() => assertVector({ sum: 3, extra: 'x' }, { sum: 3 })).not.toThrow();
  });

  it('hỏng khi kết quả thiếu một khóa của expected', () => {
    expect(() => assertVector({ other: 3 }, { sum: 3 })).toThrow();
  });

  it('hỏng khi khóa thiếu dù expected là null', () => {
    expect(() => assertVector({}, { sum: null })).toThrow();
  });

  it('so sánh tuyệt đối, không làm tròn hộ', () => {
    expect(() => assertVector({ marginPercent: 24.67 }, { marginPercent: 24.7 })).toThrow();
    expect(() => assertVector({ total: 113000.4 }, { total: 113000 })).toThrow();
  });

  it('so sánh sâu đối tượng và mảng lồng nhau', () => {
    expect(() => assertVector({ lines: [{ code: 'a', amount: 1 }] }, { lines: [{ code: 'a', amount: 1 }] })).not.toThrow();
    expect(() => assertVector({ lines: [{ code: 'a', amount: 2 }] }, { lines: [{ code: 'a', amount: 1 }] })).toThrow();
  });

  it('hỏng khi hàm không trả về đối tượng', () => {
    expect(() => assertVector(undefined, { sum: 3 })).toThrow();
  });
});

describe('spec/test-vectors.json', () => {
  const modules = Object.keys(specVectors).filter((key) => key !== '_readme');

  it.each(modules)('%s có ít nhất một vector, mỗi vector có input và expected', (key) => {
    for (const vector of getVectors(key)) {
      expect(vector.input).toBeDefined();
      expect(typeof vector.expected).toBe('object');
      expect(vector.expected).not.toBeNull();
    }
  });
});

// Chính runVectors: mỗi vector thành một test case đặt tên theo name hoặc số thứ tự.
const seen: string[] = [];
runVectors<{ a: number; b: number }>(
  'US-99_cong',
  (input) => {
    seen.push(expect.getState().currentTestName ?? '');
    return { sum: input.a + input.b, extra: true };
  },
  fixture,
);

afterAll(() => {
  expect(seen).toEqual(['US-99_cong cộng hai số', 'US-99_cong vector 2']);
});
