import { computeQuangCao, fromRecordInputs, textsFromHandoff, toCalcInput, toRecordInputs } from './record';
import { EMPTY_TEXTS } from './schema';

const JOURNEY = { price: '150.000', profitBeforeAds: '49.000', targetProfit: '20.000', runningRoas: '4,0', dailyBudget: '500.000' };

describe('Quảng cáo: ô nhập → phép tính', () => {
  it('hành trình của story ra đúng các số của AC', () => {
    expect(computeQuangCao(JOURNEY)).toMatchObject({
      breakEvenRoas: 3.06,
      targetRoas: 5.17,
      actualSpendPerOrder: 37500,
      profitAfterAds: 11500,
      dailyProfitApprox: 153000,
      status: 'PROFIT_BELOW_TARGET',
    });
  });

  it('ô không bắt buộc bỏ trống thì chưa có mục tiêu, chưa kiểm chiến dịch', () => {
    expect(toCalcInput({ ...EMPTY_TEXTS, price: '150.000', profitBeforeAds: '49.000' })).toEqual({ price: 150000, profitBeforeAds: 49000 });
  });

  it('lãi mong muốn nhập 0 vẫn là mục tiêu', () => {
    expect(toCalcInput({ ...JOURNEY, targetProfit: '0' }).targetProfit).toBe(0);
  });
});

describe('Quảng cáo: bản ghi', () => {
  it('lưu rồi mở lại giữ nguyên số đã nhập', () => {
    const inputs = toRecordInputs(JOURNEY);
    expect(inputs).toEqual({ price: 150000, profitBeforeAds: 49000, targetProfit: 20000, runningRoas: 4, dailyBudget: 500000 });
    expect(fromRecordInputs(inputs)).toEqual({ ...JOURNEY, runningRoas: '4' });
    expect(fromRecordInputs({ runningRoas: 4.5 }).runningRoas).toBe('4,5');
  });

  it('lãi trước quảng cáo âm từ Lãi sàn hiện kèm dấu trừ và tính là lỗ trước quảng cáo', () => {
    const texts = textsFromHandoff({ price: 150000, profitBeforeAds: -21000 });
    expect(texts.profitBeforeAds).toBe('-21.000');
    expect(computeQuangCao(texts).lossBeforeAds).toBe(true);
    expect(fromRecordInputs(toRecordInputs(texts)).profitBeforeAds).toBe('-21.000');
  });
});
