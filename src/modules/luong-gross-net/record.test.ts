import { bundledFeeTable, bundledSalaryTaxParams } from '@/core/fee-table';

import { computeLuong, fromRecordInputs, summarizeRecord, withOneMoreDependant } from './record';

describe('Lương gross/net: bản ghi', () => {
  it('bộ tham số đóng gói sẵn cho đúng ví dụ AC 1', () => {
    expect(computeLuong({ direction: 'grossToNet', amount: '20.000.000', dependants: 0 }, bundledFeeTable)).toMatchObject({ insurance: 2100000, tax: 120000, net: 17780000 });
  });

  it('ô trống hoặc 0 đ thì chưa có kết quả', () => {
    expect(computeLuong({ direction: 'grossToNet', amount: '', dependants: 0 }, bundledFeeTable)).toBeNull();
    expect(computeLuong({ direction: 'netToGross', amount: '0', dependants: 0 }, bundledFeeTable)).toBeNull();
  });

  it('bảng phí đổi tham số thì con số chính tính lại theo tham số mới', () => {
    const inputs = { direction: 'grossToNet', amount: 20000000, dependants: 0 };
    expect(summarizeRecord(inputs, bundledFeeTable)).toEqual({ value: 17780000, kind: 'amount' });
    const table = { ...bundledFeeTable, version: bundledFeeTable.version + 1, salaryTax: { ...bundledSalaryTaxParams, personalDeduction: 18000000 } };
    expect(summarizeRecord(inputs, table)).toEqual({ value: 17900000, kind: 'amount' });
    expect(summarizeRecord({ ...inputs, direction: 'netToGross', amount: 17780000 }, bundledFeeTable)).toEqual({ value: 20000000, kind: 'amount' });
  });

  it('bản ghi hỏng thì về giá trị an toàn', () => {
    expect(fromRecordInputs({ direction: 'x', amount: -5, dependants: 99 })).toEqual({
      direction: 'grossToNet',
      amount: '',
      dependants: 20,
      insuranceMode: 'full',
      insuranceBase: '',
    });
  });

  it('tính đúng theo mức đóng BHXH tối thiểu và tự nhập', () => {
    const minResult = computeLuong({ direction: 'grossToNet', amount: '20.000.000', dependants: 0, insuranceMode: 'minimum', insuranceBase: '' }, bundledFeeTable)!;
    // 5.310.000 × (8% + 1.5% + 1%) = 424.800 + 79.650 + 53.100 = 557.550 đ
    expect(minResult.insuranceBase).toBe(5310000);
    expect(minResult.insurance).toBe(557550);

    const customResult = computeLuong({ direction: 'grossToNet', amount: '20.000.000', dependants: 0, insuranceMode: 'custom', insuranceBase: '10.000.000' }, bundledFeeTable)!;
    expect(customResult.insuranceBase).toBe(10000000);
    expect(customResult.insurance).toBe(1050000);
  });

  it('gợi ý thêm người phụ thuộc chỉ khi đang chịu thuế', () => {
    const state = { direction: 'grossToNet' as const, amount: '20.000.000', dependants: 0 };
    const result = computeLuong(state, bundledFeeTable)!;
    expect(withOneMoreDependant(state, result, bundledFeeTable)).toMatchObject({ tax: 0, net: 17900000 });
    const free = computeLuong({ ...state, dependants: 1 }, bundledFeeTable)!;
    expect(withOneMoreDependant({ ...state, dependants: 1 }, free, bundledFeeTable)).toBeNull();
  });
});
