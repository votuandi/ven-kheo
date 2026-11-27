// Bộ chạy test vector dùng chung. Mọi test hàm tính đọc số liệu qua đây, không chép tay con số.
// Hợp đồng: spec/README.md, mục "Helper test dùng chung".
import specVectors from '../../spec/test-vectors.json';

export type Vector = {
  name?: string;
  assumption?: boolean;
  input: unknown;
  expected: Record<string, unknown>;
};

/** Nội dung dạng spec/test-vectors.json: mã module → danh sách vector, cùng khóa `_readme`. */
export type VectorSource = Record<string, unknown>;

const README_KEY = '_readme';

/** Lấy danh sách vector của một module; báo lỗi khi khóa không tồn tại hoặc danh sách rỗng. */
export function getVectors(key: string, source: VectorSource = specVectors): Vector[] {
  const list = key === README_KEY || !Object.hasOwn(source, key) ? undefined : source[key];
  if (!Array.isArray(list)) {
    throw new Error(`Không có nhóm vector "${key}" trong spec/test-vectors.json`);
  }
  if (list.length === 0) {
    throw new Error(`Nhóm vector "${key}" rỗng`);
  }
  return list as Vector[];
}

/** Tên test case: `name` của vector, hoặc số thứ tự bắt đầu từ 1. */
export function vectorCaseName(vector: Vector, index: number): string {
  return vector.name ?? `vector ${index + 1}`;
}

/**
 * So từng khóa trong `expected` với kết quả bằng `toEqual`. Khóa thừa trong kết quả được bỏ qua;
 * khóa thiếu làm test hỏng. Không làm tròn hộ: hàm tính phải tự làm tròn theo AC.
 */
export function assertVector(actual: unknown, expected: Record<string, unknown>): void {
  expect(actual).toBeInstanceOf(Object);
  const result = actual as Record<string, unknown>;
  const picked: Record<string, unknown> = {};
  for (const field of Object.keys(expected)) {
    if (Object.hasOwn(result, field)) picked[field] = result[field];
  }
  expect(picked).toEqual(expected);
}

/** Mỗi vector của `key` thành một test case trong một nhóm `describe(key)`. */
export function runVectors<Input = unknown>(
  key: string,
  fn: (input: Input) => unknown,
  source: VectorSource = specVectors,
): void {
  const vectors = getVectors(key, source);
  describe(key, () => {
    vectors.forEach((vector, index) => {
      it(vectorCaseName(vector, index), () => {
        assertVector(fn(vector.input as Input), vector.expected);
      });
    });
  });
}
