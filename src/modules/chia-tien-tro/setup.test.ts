import { emptyAmounts, initialAmounts, missingReason, nextPersonId, readSavedBills, readSetup, removePerson, splitMonth, toSetupValue } from './setup';

describe('readSetup', () => {
  it('chưa lưu gì: có sẵn một người ở đủ tháng, đứng tên phòng, mọi khoản chia theo ngày ở', () => {
    expect(readSetup(undefined, 'Bạn', 31)).toEqual({
      people: [{ id: 'person-1', name: 'Bạn', days: 31, weight: 1 }],
      holderId: 'person-1',
      methods: { room: 'byDays', electricity: 'byDays', water: 'byDays', internet: 'byDays', other: 'byDays' },
    });
  });

  it('AC 4: đọc lại đúng người ở, người đứng tên và cách chia đã lưu', () => {
    const setup = {
      people: [
        { id: 'person-1', name: 'An', days: 30, weight: 2 },
        { id: 'person-3', name: 'Chi', days: 15, weight: 1 },
      ],
      holderId: 'person-3',
      methods: { room: 'byDays', electricity: 'custom', water: 'equal', internet: 'equal', other: 'byDays' },
    } as const;
    expect(readSetup(toSetupValue(readSetup(setup, 'Bạn', 31)), 'Bạn', 31)).toEqual(setup);
  });

  it('bỏ dòng hỏng, số ngày sai về đủ tháng, người đứng tên không còn thì người đầu đứng tên', () => {
    const setup = readSetup(
      { people: [{ id: 'a', name: 'An', days: 40, weight: -1 }, { id: 'a', name: 'Trùng' }, 'hỏng'], holderId: 'x', methods: { room: 'lạ' } },
      'Bạn',
      30,
    );
    expect(setup.people).toEqual([{ id: 'a', name: 'An', days: 30, weight: 1 }]);
    expect(setup.holderId).toBe('a');
    expect(setup.methods.room).toBe('byDays');
  });
});

describe('các khoản của tháng', () => {
  const saved = readSavedBills({ month: '2026-11', amounts: { room: 3500000, electricity: 900000, water: 300000, internet: 300000, other: -5 } });

  it('cùng tháng thì điền lại đủ; tháng mới chỉ điền tiền phòng và internet', () => {
    expect(initialAmounts(saved, '2026-11')).toEqual({ room: 3500000, electricity: 900000, water: 300000, internet: 300000, other: 0 });
    expect(initialAmounts(saved, '2026-12')).toEqual({ room: 3500000, electricity: 0, water: 0, internet: 300000, other: 0 });
    expect(initialAmounts(null, '2026-12')).toEqual(emptyAmounts());
    expect(readSavedBills('hỏng')).toBeNull();
  });
});

describe('người ở', () => {
  const setup = readSetup(
    { people: [{ id: 'person-1', name: 'An', days: 30, weight: 1 }, { id: 'person-2', name: 'Bình', days: 30, weight: 1 }], holderId: 'person-1' },
    'Bạn',
    30,
  );

  it('mã người mới không trùng', () => {
    expect(nextPersonId(setup.people)).toBe('person-3');
  });

  it('bỏ người đứng tên thì người đầu còn lại đứng tên', () => {
    expect(removePerson(setup, 'person-1').holderId).toBe('person-2');
    expect(removePerson(setup, 'person-2').holderId).toBe('person-1');
  });

  it('báo lý do chưa chia được', () => {
    const amounts = { ...emptyAmounts(), room: 1000000 };
    expect(missingReason(setup, emptyAmounts())).toBe('amounts');
    expect(missingReason({ ...setup, people: [] }, amounts)).toBe('people');
    expect(missingReason({ ...setup, people: setup.people.map((p) => ({ ...p, days: 0 })) }, amounts)).toBe('days');
    expect(missingReason({ ...setup, methods: { ...setup.methods, room: 'custom' }, people: setup.people.map((p) => ({ ...p, weight: 0 })) }, amounts)).toBe('weights');
    expect(missingReason(setup, amounts)).toBeNull();
    expect(splitMonth(setup, amounts)?.totals).toEqual([500000, 500000]);
  });
});
