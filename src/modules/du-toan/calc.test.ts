import { runVectors } from '@/test/vectors';

import { calcConcrete, calcJob, calcPaint, calcTiles, estimateCost, type ConcreteInput, type PaintInput, type TileInput } from './calc';

type FloorVector = { length: number; width: number; tileSizeM: number; wasteRate: number; tilesPerBox: number };

// AC 1, AC 2: ví dụ tính tay của US-19 trong spec/test-vectors.json. Vector lát nền dùng gạch vuông `tileSizeM`.
runVectors<FloorVector | PaintInput>('US-19_du_toan', (input) =>
  'wallArea' in input
    ? calcPaint(input)
    : calcTiles({ length: input.length, width: input.width, tileLengthM: input.tileSizeM, tileWidthM: input.tileSizeM, wasteRate: input.wasteRate, tilesPerBox: input.tilesPerBox }),
);

const FLOOR: TileInput = { length: 5, width: 4, tileLengthM: 0.6, tileWidthM: 0.6, wasteRate: 0.05, tilesPerBox: 4, boxPrice: 320000 };

describe('calcTiles: lát gạch nền (AC 1, AC 3, AC 6)', () => {
  it('nền 5 × 4 m, gạch 60 × 60, hao hụt 5%, hộp 4 viên: 59 viên, 15 hộp, dư 1 viên, tiền gạch 4.800.000 đ', () => {
    expect(calcTiles(FLOOR)).toEqual({ area: 20, netArea: 20, openingsInvalid: false, tiles: 59, boxes: 15, spare: 1, cost: 4800000 });
  });

  it('nền 3 × 3 m, gạch 50 × 50, hao hụt 5%: 9 ÷ 0,25 × 1,05 = 37,8 nên 38 viên, 10 hộp 4 viên', () => {
    const result = calcTiles({ ...FLOOR, length: 3, width: 3, tileLengthM: 0.5, tileWidthM: 0.5, boxPrice: 200000 });
    expect(result).toMatchObject({ area: 9, tiles: 38, boxes: 10, spare: 2, cost: 2000000 });
  });

  it('nền 4,2 × 3,6 m, gạch 80 × 80, hao hụt 7%, hộp 3 viên: 15,12 ÷ 0,64 × 1,07 = 25,28 nên 26 viên, 9 hộp', () => {
    const result = calcTiles({ ...FLOOR, length: 4.2, width: 3.6, tileLengthM: 0.8, tileWidthM: 0.8, wasteRate: 0.07, tilesPerBox: 3, boxPrice: 450000 });
    expect(result).toMatchObject({ area: 15.12, tiles: 26, boxes: 9, spare: 1, cost: 4050000 });
  });

  it('vừa tròn số viên thì không cộng thêm: nền 6 × 6 m, gạch 60 × 60, không hao hụt, 100 viên đúng 25 hộp', () => {
    const result = calcTiles({ ...FLOOR, length: 6, width: 6, wasteRate: 0 });
    expect(result).toMatchObject({ area: 36, tiles: 100, boxes: 25, spare: 0 });
  });

  it('nền 2 × 1,5 m, gạch 30 × 30, hao hụt 10%, hộp 11 viên: 3 ÷ 0,09 × 1,1 = 36,67 nên 37 viên, 4 hộp, dư 7', () => {
    const result = calcTiles({ ...FLOOR, length: 2, width: 1.5, tileLengthM: 0.3, tileWidthM: 0.3, wasteRate: 0.1, tilesPerBox: 11, boxPrice: 150000 });
    expect(result).toMatchObject({ area: 3, tiles: 37, boxes: 4, spare: 7, cost: 600000 });
  });

  it('chưa có kích thước gạch hay số viên mỗi hộp thì chưa ra số', () => {
    expect(calcTiles({ ...FLOOR, tileLengthM: 0 })).toMatchObject({ tiles: 0, boxes: 0, cost: 0 });
    expect(calcTiles({ ...FLOOR, tilesPerBox: 0 })).toMatchObject({ tiles: 59, boxes: 0, cost: 0 });
  });
});

const WALL: TileInput = { length: 10, width: 2.7, openingsArea: 3, tileLengthM: 0.3, tileWidthM: 0.6, wasteRate: 0.05, tilesPerBox: 8, boxPrice: 280000 };

describe('calcTiles: ốp tường, trừ diện tích cửa (AC 3, AC 5, AC 6)', () => {
  it('tường dài 10 m cao 2,7 m trừ cửa 3 m², gạch 30 × 60: 24 ÷ 0,18 × 1,05 = 140 viên, 18 hộp 8 viên, dư 4', () => {
    expect(calcTiles(WALL)).toEqual({ area: 27, netArea: 24, openingsInvalid: false, tiles: 140, boxes: 18, spare: 4, cost: 5040000 });
  });

  it('tường 8 × 2,5 m không cửa, gạch 25 × 40, hao hụt 5%, hộp 10 viên: 20 ÷ 0,1 × 1,05 = 210 viên, 21 hộp', () => {
    const result = calcTiles({ ...WALL, length: 8, width: 2.5, openingsArea: 0, tileLengthM: 0.25, tileWidthM: 0.4, tilesPerBox: 10, boxPrice: 120000 });
    expect(result).toMatchObject({ netArea: 20, tiles: 210, boxes: 21, spare: 0, cost: 2520000 });
  });

  it('tường 6 × 3 m trừ cửa 2,5 m², gạch 30 × 45, hao hụt 8%, hộp 6 viên: 15,5 ÷ 0,135 × 1,08 = 124 viên, 21 hộp, dư 2', () => {
    const result = calcTiles({ ...WALL, length: 6, width: 3, openingsArea: 2.5, tileLengthM: 0.3, tileWidthM: 0.45, wasteRate: 0.08, tilesPerBox: 6, boxPrice: 100000 });
    expect(result).toMatchObject({ netArea: 15.5, tiles: 124, boxes: 21, spare: 2, cost: 2100000 });
  });

  it('tường 4 × 2,4 m trừ cửa 1,6 m², gạch 20 × 20, hao hụt 5%, hộp 25 viên: 8 ÷ 0,04 × 1,05 = 210 viên, 9 hộp, dư 15', () => {
    const result = calcTiles({ ...WALL, length: 4, width: 2.4, openingsArea: 1.6, tileLengthM: 0.2, tileWidthM: 0.2, tilesPerBox: 25, boxPrice: 90000 });
    expect(result).toMatchObject({ netArea: 8, tiles: 210, boxes: 9, spare: 15, cost: 810000 });
  });

  it('tường 5 × 3 m trừ cửa 15 m² (bằng cả tường): còn 0 m², không cần gạch', () => {
    expect(calcTiles({ ...WALL, length: 5, width: 3, openingsArea: 15 })).toMatchObject({ netArea: 0, openingsInvalid: false, tiles: 0, boxes: 0 });
  });

  it('diện tích cửa lớn hơn diện tích tường thì báo không hợp lệ và chưa ra số (AC 5)', () => {
    expect(calcTiles({ ...WALL, openingsArea: 27.5 })).toMatchObject({ area: 27, netArea: 0, openingsInvalid: true, tiles: 0, boxes: 0, cost: 0 });
  });
});

const PAINT: PaintInput = { wallArea: 54, openingsArea: 4, coats: 2, coverageM2PerLitre: 10, litresPerCan: 5, canPrice: 650000 };

describe('calcPaint: sơn tường (AC 2, AC 3, AC 5, AC 6)', () => {
  it('tường 54 m² trừ cửa 4 m², 2 lớp, phủ 10 m² mỗi lít: 10 lít, 2 thùng 5 lít, tiền sơn 1.300.000 đ', () => {
    expect(calcPaint(PAINT)).toEqual({ paintArea: 50, openingsInvalid: false, litres: 10, cans: 2, cost: 1300000 });
  });

  it('tường 40 m², 2 lớp, phủ 12 m² mỗi lít: 6,67 lít làm tròn lên 6,7 lít, 2 thùng 5 lít', () => {
    expect(calcPaint({ ...PAINT, wallArea: 40, openingsArea: 0, coverageM2PerLitre: 12 })).toMatchObject({ paintArea: 40, litres: 6.7, cans: 2 });
  });

  it('tường 72 m² trừ cửa 6 m², 3 lớp, phủ 11 m² mỗi lít: 18 lít, thùng 18 lít vừa đủ 1 thùng', () => {
    expect(calcPaint({ ...PAINT, wallArea: 72, openingsArea: 6, coats: 3, coverageM2PerLitre: 11, litresPerCan: 18, canPrice: 2100000 })).toMatchObject({
      paintArea: 66,
      litres: 18,
      cans: 1,
      cost: 2100000,
    });
  });

  it('tường 30 m², 1 lớp lót, phủ 8 m² mỗi lít: 3,75 lít làm tròn lên 3,8 lít, 1 thùng 5 lít', () => {
    expect(calcPaint({ ...PAINT, wallArea: 30, openingsArea: 0, coats: 1, coverageM2PerLitre: 8 })).toMatchObject({ litres: 3.8, cans: 1, cost: 650000 });
  });

  it('tường 100 m² trừ cửa 10 m², 2 lớp, phủ 10 m² mỗi lít: 18 lít, cần 4 thùng 5 lít', () => {
    expect(calcPaint({ ...PAINT, wallArea: 100, openingsArea: 10 })).toMatchObject({ paintArea: 90, litres: 18, cans: 4, cost: 2600000 });
  });

  it('diện tích cửa lớn hơn diện tích tường thì báo không hợp lệ (AC 5)', () => {
    expect(calcPaint({ ...PAINT, openingsArea: 60 })).toMatchObject({ paintArea: 0, openingsInvalid: true, litres: 0, cans: 0, cost: 0 });
  });

  it('chưa có độ phủ thì chưa ra số; chưa có thể tích thùng thì chưa ra số thùng', () => {
    expect(calcPaint({ ...PAINT, coverageM2PerLitre: 0 })).toMatchObject({ litres: 0, cans: 0 });
    expect(calcPaint({ ...PAINT, litresPerCan: 0 })).toMatchObject({ litres: 10, cans: 0, cost: 0 });
  });
});

const CONCRETE: ConcreteInput = {
  length: 5,
  width: 4,
  thickness: 0.1,
  wasteRate: 0,
  cementKgPerM3: 350,
  sandM3PerM3: 0.48,
  stoneM3PerM3: 0.9,
  cementBagKg: 50,
  bagPrice: 95000,
  sandPrice: 350000,
  stonePrice: 450000,
};

describe('calcConcrete: đổ bê tông (AC 3, AC 6)', () => {
  it('sàn 5 × 4 m dày 10 cm: 2 m³, 700 kg xi măng = 14 bao, cát 0,96 m³ nên 1 m³, đá 1,8 m³', () => {
    expect(calcConcrete(CONCRETE)).toEqual({ volume: 2, cementBags: 14, sandM3: 1, stoneM3: 1.8, cost: 1330000 + 350000 + 810000 });
  });

  it('sàn 3 × 3 m dày 8 cm, hao hụt 2%: 0,7344 m³, 257 kg xi măng nên 6 bao, cát 0,4 m³, đá 0,7 m³', () => {
    const result = calcConcrete({ ...CONCRETE, length: 3, width: 3, thickness: 0.08, wasteRate: 0.02 });
    expect(result).toMatchObject({ volume: 0.7344, cementBags: 6, sandM3: 0.4, stoneM3: 0.7, cost: 570000 + 140000 + 315000 });
  });

  it('móng 10 × 0,4 m sâu 0,3 m: 1,2 m³, 420 kg xi măng nên 9 bao, cát 0,6 m³, đá 1,1 m³', () => {
    expect(calcConcrete({ ...CONCRETE, length: 10, width: 0.4, thickness: 0.3 })).toMatchObject({ volume: 1.2, cementBags: 9, sandM3: 0.6, stoneM3: 1.1 });
  });

  it('cấp phối khác: 300 kg xi măng, bao 40 kg, 1 m³ bê tông cần 8 bao (7,5 làm tròn lên)', () => {
    expect(calcConcrete({ ...CONCRETE, length: 1, width: 1, thickness: 1, cementKgPerM3: 300, cementBagKg: 40 })).toMatchObject({ volume: 1, cementBags: 8 });
  });

  it('sân 6 × 5 m dày 12 cm, hao hụt 2,5%: 3,69 m³, 1291,5 kg nên 26 bao, cát 1,8 m³, đá 3,4 m³', () => {
    const result = calcConcrete({ ...CONCRETE, length: 6, width: 5, thickness: 0.12, wasteRate: 0.025 });
    expect(result).toMatchObject({ volume: 3.69, cementBags: 26, sandM3: 1.8, stoneM3: 3.4 });
  });

  it('chưa có độ dày thì chưa ra số', () => {
    expect(calcConcrete({ ...CONCRETE, thickness: 0 })).toEqual({ volume: 0, cementBags: 0, sandM3: 0, stoneM3: 0, cost: 0 });
  });
});

describe('bất biến: số mua luôn đủ dùng và không thừa cả hộp, cả thùng (AC 3)', () => {
  // Dãy số giả ngẫu nhiên cố định để lần chạy nào cũng như nhau.
  const random = (() => {
    let seed = 19;
    return (min: number, max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return min + (seed % (max - min + 1));
    };
  })();
  const RUNS = 400;

  it('gạch: số viên ≥ lượng cần, số hộp đủ chứa số viên và bớt một hộp thì thiếu', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const [l, w] = [random(1, 2000) / 100, random(1, 2000) / 100];
      const [a, b] = [random(10, 120) / 100, random(10, 120) / 100];
      const waste = random(0, 30) / 100;
      const perBox = random(1, 30);
      const result = calcTiles({ length: l, width: w, tileLengthM: a, tileWidthM: b, wasteRate: waste, tilesPerBox: perBox, boxPrice: 1 });
      const need = ((l * w) / (a * b)) * (1 + waste);
      expect(result.tiles).toBeGreaterThanOrEqual(need - 1e-6);
      expect(result.tiles - 1).toBeLessThan(need + 1e-6);
      expect(Number.isInteger(result.tiles) && Number.isInteger(result.boxes)).toBe(true);
      expect(result.boxes * perBox).toBeGreaterThanOrEqual(result.tiles);
      expect((result.boxes - 1) * perBox).toBeLessThan(result.tiles);
    }
  });

  it('sơn: số lít ≥ lượng cần, số thùng đủ chứa lượng cần và bớt một thùng thì thiếu', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const area = random(1, 20000) / 100;
      const coats = random(1, 3);
      const coverage = random(5, 15);
      const perCan = random(1, 20);
      const result = calcPaint({ wallArea: area, openingsArea: 0, coats, coverageM2PerLitre: coverage, litresPerCan: perCan, canPrice: 1 });
      const need = (area * coats) / coverage;
      expect(result.litres).toBeGreaterThanOrEqual(need - 1e-9);
      expect(result.cans * perCan).toBeGreaterThanOrEqual(need - 1e-9);
      expect((result.cans - 1) * perCan).toBeLessThan(need);
    }
  });

  it('bê tông: số bao xi măng đủ cho lượng cần và bớt một bao thì thiếu', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const input = { ...CONCRETE, length: random(1, 2000) / 100, width: random(1, 2000) / 100, thickness: random(5, 50) / 100, wasteRate: random(0, 5) / 100 };
      const result = calcConcrete(input);
      const kg = input.length * input.width * input.thickness * (1 + input.wasteRate) * input.cementKgPerM3;
      expect(result.cementBags * input.cementBagKg).toBeGreaterThanOrEqual(kg - 1e-6);
      expect((result.cementBags - 1) * input.cementBagKg).toBeLessThan(kg + 1e-6);
    }
  });
});

describe('calcJob: từ số đã nhập (cm, m) đến dòng vật tư theo đơn vị bán', () => {
  it('lát nền 5 × 4 m gạch 60 × 60 cm: 15 hộp × 320.000 đ', () => {
    const job = calcJob({ kind: 'floor', length: 5, width: 4, openingsArea: 0, tileLengthCm: 60, tileWidthCm: 60, wasteRate: 0.05, tilesPerBox: 4, boxPrice: 320000 });
    expect(job.lines).toEqual([{ material: 'tiles', quantity: 15, unitPrice: 320000, cost: 4800000 }]);
    expect(job.ready).toBe(true);
  });

  it('sơn chu vi 18 m cao 3 m trừ cửa 4 m², 2 lớp: 10 lít, 2 thùng 5 lít (hành trình của story)', () => {
    const job = calcJob({ kind: 'paint', perimeter: 18, height: 3, openingsArea: 4, coats: 2, coverageM2PerLitre: 10, litresPerCan: 5, canPrice: 650000 });
    expect(job.result).toMatchObject({ paintArea: 50, litres: 10, cans: 2 });
    expect(job.cost).toBe(1300000);
  });

  it('bê tông dày 10 cm: ba dòng xi măng, cát, đá; tổng tiền bằng tổng ba dòng', () => {
    const { thickness: _, ...rest } = CONCRETE;
    const job = calcJob({ ...rest, kind: 'concrete', thicknessCm: 10 });
    expect(job.lines.map((line) => [line.material, line.quantity, line.cost])).toEqual([
      ['cement', 14, 1330000],
      ['sand', 1, 350000],
      ['stone', 1.8, 810000],
    ]);
    expect(job.cost).toBe(job.lines.reduce((sum, line) => sum + line.cost, 0));
  });

  it('cộng nhiều phòng thành một dự toán', () => {
    const floor = calcJob({ kind: 'floor', length: 5, width: 4, openingsArea: 0, tileLengthCm: 60, tileWidthCm: 60, wasteRate: 0.05, tilesPerBox: 4, boxPrice: 320000 });
    const paint = calcJob({ kind: 'paint', perimeter: 18, height: 3, openingsArea: 4, coats: 2, coverageM2PerLitre: 10, litresPerCan: 5, canPrice: 650000 });
    expect(estimateCost([floor, paint])).toBe(6100000);
  });
});
