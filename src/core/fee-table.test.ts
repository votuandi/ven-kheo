import { bundledConstructionNorms, bundledDriverDefaults, bundledFeeTable, bundledSalaryTaxParams, bundledShiftPayFactors, constructionNormsOf, driverDefaultsOf, formatFeeDate, parseFeeTable, salaryTaxParamsOf, shiftPayFactorsOf } from '@/core/fee-table';

describe('bảng phí đóng gói sẵn', () => {
  it('có ba sàn và còn đánh dấu số minh họa', () => {
    expect(bundledFeeTable.platforms.map((p) => p.id)).toEqual(['shopee', 'tiktok', 'lazada']);
    expect(bundledFeeTable.sample).toBe(true);
  });

  it('TikTok Shop khớp mức phí minh họa của US-03 AC 1', () => {
    const tiktok = bundledFeeTable.platforms.find((p) => p.id === 'tiktok');
    expect(tiktok?.fees).toEqual([
      { code: 'commission', name: 'Hoa hồng nền tảng', type: 'percent', rate: 0.04, base: 'price', effectiveFrom: '2026-07-03' },
      { code: 'transaction', name: 'Phí giao dịch', type: 'percent', rate: 0.06, base: 'price', effectiveFrom: '2026-05-09' },
      { code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 3000, effectiveFrom: '2025-10-27' },
    ]);
  });
});

describe('parseFeeTable', () => {
  const valid = {
    version: 1,
    sample: false,
    updatedAt: '2026-08-03',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [{ code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 0, effectiveFrom: '2026-08-03' }] }],
  };
  const info = { name: 'Phí A', effectiveFrom: '2026-08-03' };

  it('đọc bảng hợp lệ', () => {
    expect(parseFeeTable(valid).platforms[0]?.fees).toEqual([{ code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 0, effectiveFrom: '2026-08-03' }]);
  });

  it('đọc mức trần và bỏ qua trường lạ', () => {
    const fee = { code: 'xtra', ...info, type: 'percent', rate: 0.05, base: 'price', cap: 50000, optional: true };
    expect(parseFeeTable({ ...valid, platforms: [{ id: 'x', name: 'X', fees: [fee] }] }).platforms[0]?.fees[0]).toEqual({
      code: 'xtra',
      ...info,
      type: 'percent',
      rate: 0.05,
      base: 'price',
      cap: 50000,
    });
  });

  it.each([
    ['tỷ lệ từ 100% trở lên', { code: 'a', ...info, type: 'percent', rate: 1, base: 'price' }],
    ['cơ sở tính lạ', { code: 'a', ...info, type: 'percent', rate: 0.1, base: 'total' }],
    ['mức trần lẻ đồng', { code: 'a', ...info, type: 'percent', rate: 0.1, base: 'price', cap: 0.5 }],
    ['phí cố định lẻ đồng', { code: 'a', ...info, type: 'fixed', amount: 1.5 }],
    ['phí cố định âm', { code: 'a', ...info, type: 'fixed', amount: -1 }],
    ['thiếu tên hiển thị', { code: 'a', effectiveFrom: '2026-08-03', type: 'fixed', amount: 0 }],
    ['thiếu ngày áp dụng', { code: 'a', name: 'Phí A', type: 'fixed', amount: 0 }],
    ['ngày áp dụng không có thật', { code: 'a', name: 'Phí A', effectiveFrom: '2026-02-30', type: 'fixed', amount: 0 }],
  ])('từ chối %s', (_, fee) => {
    expect(() => parseFeeTable({ ...valid, platforms: [{ id: 'x', name: 'X', fees: [fee] }] })).toThrow();
  });

  it('từ chối ngày sai dạng và mã sàn trùng', () => {
    expect(() => parseFeeTable({ ...valid, updatedAt: '03/08/2026' })).toThrow();
    expect(() => parseFeeTable({ ...valid, platforms: [...valid.platforms, ...valid.platforms] })).toThrow();
  });
});

describe('formatFeeDate', () => {
  it('đổi YYYY-MM-DD thành dd/mm/yyyy, không lệch theo múi giờ', () => {
    expect(formatFeeDate('2026-08-03')).toBe('03/08/2026');
    expect(formatFeeDate('2026-01-01')).toBe('01/01/2026');
  });
});

describe('định mức Dự toán sửa nhà (US-19)', () => {
  const valid = {
    version: 2,
    sample: true,
    updatedAt: '2026-12-11',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [] }],
  };

  it('bản đóng gói sẵn có định mức minh họa: hao hụt gạch 5%, sơn phủ 10 m² mỗi lít, bao xi măng 50 kg', () => {
    expect(bundledConstructionNorms).toMatchObject({ floorTileWaste: 0.05, wallTileWaste: 0.05, paintCoverageM2PerLitre: 10, cementBagKg: 50 });
  });

  it('bản tải về có định mức mới thì dùng định mức đó', () => {
    const table = parseFeeTable({ ...valid, construction: { ...bundledConstructionNorms, floorTileWaste: 0.07 } });
    expect(constructionNormsOf(table).floorTileWaste).toBe(0.07);
  });

  it.each([
    ['thiếu mục định mức', undefined],
    ['hao hụt từ 100% trở lên', { ...bundledConstructionNorms, wallTileWaste: 1 }],
    ['độ phủ bằng 0', { ...bundledConstructionNorms, paintCoverageM2PerLitre: 0 }],
    ['thiếu một số', { floorTileWaste: 0.05 }],
  ])('%s thì vẫn đọc bảng phí và dùng định mức đóng gói sẵn', (_, construction) => {
    const table = parseFeeTable({ ...valid, construction });
    expect(table.construction).toBeUndefined();
    expect(constructionNormsOf(table)).toEqual(bundledConstructionNorms);
  });
});

describe('hệ số Lương ca (US-20)', () => {
  const valid = {
    version: 2,
    sample: true,
    updatedAt: '2026-12-11',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [] }],
  };

  it('bản đóng gói sẵn có hệ số minh họa theo Bộ luật Lao động 2019 và còn đánh dấu số minh họa', () => {
    expect(bundledShiftPayFactors).toEqual({ sample: true, overtimeWeekday: 1.5, overtimeRestDay: 2, overtimeHoliday: 3, nightExtra: 0.3 });
  });

  it('bản tải về có hệ số mới thì dùng hệ số đó', () => {
    const table = parseFeeTable({ ...valid, shiftPay: { ...bundledShiftPayFactors, nightExtra: 0.35, sample: false } });
    expect(shiftPayFactorsOf(table)).toMatchObject({ nightExtra: 0.35, sample: false });
  });

  it.each([
    ['thiếu mục hệ số', undefined],
    ['hệ số âm', { ...bundledShiftPayFactors, overtimeWeekday: -1 }],
    ['thiếu một hệ số', { overtimeWeekday: 1.5 }],
  ])('%s thì vẫn đọc bảng phí và dùng hệ số đóng gói sẵn', (_, shiftPay) => {
    const table = parseFeeTable({ ...valid, shiftPay });
    expect(table.shiftPay).toBeUndefined();
    expect(shiftPayFactorsOf(table)).toEqual(bundledShiftPayFactors);
  });
});

describe('tham số Lương gross/net (US-21)', () => {
  const valid = {
    version: 2,
    sample: true,
    updatedAt: '2026-12-11',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [] }],
  };

  it('bản đóng gói sẵn có ngày hiệu lực và mức đóng BHXH tối thiểu vùng I 2026', () => {
    expect(bundledSalaryTaxParams).toMatchObject({
      sample: false,
      effectiveFrom: '2026-01-01',
      minimumInsuranceBase: 5310000,
      personalDeduction: 15500000,
      dependantDeduction: 6200000,
    });
    expect(bundledSalaryTaxParams.insurance.reduce((sum, part) => sum + part.employeeRate, 0)).toBeCloseTo(0.105, 10);
    expect(bundledSalaryTaxParams.brackets.at(-1)?.upTo).toBeNull();
  });

  it('bản tải về có tham số mới thì dùng tham số đó', () => {
    const table = parseFeeTable({ ...valid, salaryTax: { ...bundledSalaryTaxParams, effectiveFrom: '2027-01-01', sample: false } });
    expect(salaryTaxParamsOf(table)).toMatchObject({ effectiveFrom: '2027-01-01', sample: false });
  });

  it.each([
    ['thiếu mục tham số', undefined],
    ['thiếu ngày hiệu lực', { ...bundledSalaryTaxParams, effectiveFrom: undefined }],
    ['mức đóng âm', { ...bundledSalaryTaxParams, insurance: [{ code: 'social', employeeRate: -0.08, employerRate: 0.175, cap: 46800000 }] }],
    ['bậc thuế không tăng dần', { ...bundledSalaryTaxParams, brackets: [{ upTo: 10000000, rate: 0.05 }, { upTo: 5000000, rate: 0.1 }, { upTo: null, rate: 0.2 }] }],
    ['bậc cuối có trần', { ...bundledSalaryTaxParams, brackets: [{ upTo: 10000000, rate: 0.05 }] }],
    ['giảm trừ lẻ đồng', { ...bundledSalaryTaxParams, personalDeduction: 15500000.5 }],
  ])('%s thì vẫn đọc bảng phí và dùng tham số đóng gói sẵn', (_, salaryTax) => {
    const table = parseFeeTable({ ...valid, salaryTax });
    expect(table.salaryTax).toBeUndefined();
    expect(salaryTaxParamsOf(table)).toEqual(bundledSalaryTaxParams);
  });
});

describe('thông số Tài xế công nghệ (US-22)', () => {
  const valid = {
    version: 2,
    sample: true,
    updatedAt: '2026-12-11',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [] }],
  };

  it('bản đóng gói sẵn có số minh họa của mockup và còn đánh dấu số minh họa', () => {
    expect(bundledDriverDefaults).toEqual({ sample: true, commissionRate: 0.25, litersPer100Km: 2.2, fuelPrice: 20830, costPerKm: 350 });
  });

  it('bản tải về có thông số mới thì dùng thông số đó', () => {
    const table = parseFeeTable({ ...valid, driver: { ...bundledDriverDefaults, fuelPrice: 21500, sample: false } });
    expect(driverDefaultsOf(table)).toMatchObject({ fuelPrice: 21500, sample: false });
  });

  it.each([
    ['thiếu mục thông số', undefined],
    ['chiết khấu 100%', { ...bundledDriverDefaults, commissionRate: 1 }],
    ['giá xăng lẻ đồng', { ...bundledDriverDefaults, fuelPrice: 20830.5 }],
    ['thiếu khấu hao', { commissionRate: 0.25, litersPer100Km: 2.2, fuelPrice: 20830 }],
  ])('%s thì vẫn đọc bảng phí và dùng bản đóng gói sẵn', (_, driver) => {
    const table = parseFeeTable({ ...valid, driver });
    expect(table.driver).toBeUndefined();
    expect(driverDefaultsOf(table)).toEqual(bundledDriverDefaults);
  });
});
