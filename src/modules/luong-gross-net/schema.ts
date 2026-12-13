// Trạng thái màn và bản ghi của Lương gross/net (US-21). Bản ghi chỉ giữ số đã nhập: chiều tính, số tiền, số người
// phụ thuộc.
export const MODULE_ID = 'luong-gross-net';

/** Chiều tính: từ lương gross ra lương nhận, hay từ lương muốn nhận ra gross. */
export const directions = ['grossToNet', 'netToGross'] as const;
export type Direction = (typeof directions)[number];

/** Mức lương đóng BHXH: đóng đủ trên lương gross, đóng tối thiểu (lương tối thiểu vùng), hoặc tự nhập. */
export const insuranceModes = ['full', 'minimum', 'custom'] as const;
export type InsuranceMode = (typeof insuranceModes)[number];

/** Số người phụ thuộc tối đa chọn được trên màn. */
export const MAX_DEPENDANTS = 20;

export type LuongState = {
  direction: Direction;
  /** Chuỗi đang hiện trong ô lương, ví dụ `20.000.000`. */
  amount: string;
  dependants: number;
  insuranceMode?: InsuranceMode;
  /** Chuỗi mức đóng BHXH khi chọn `custom`. */
  insuranceBase?: string;
};

export const EMPTY_STATE: LuongState = {
  direction: 'grossToNet',
  amount: '',
  dependants: 0,
  insuranceMode: 'full',
  insuranceBase: '',
};
