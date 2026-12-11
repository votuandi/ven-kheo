// Hàm tính thuần của Dự toán sửa nhà (US-19). Không đọc cấu hình, giờ máy hay kho lưu: định mức (hao hụt,
// độ phủ sơn, cấp phối bê tông) đi vào qua tham số. Kích thước tính bằng mét, diện tích m², thể tích m³.
import { roundMoney } from '@/core/money';

/** Bốn loại việc, theo thứ tự trên màn. */
export const JOB_KINDS = ['floor', 'wall', 'paint', 'concrete'] as const;
export type JobKind = (typeof JOB_KINDS)[number];

/** Sai số dấu phẩy động khi nhân chia số thập phân (24 ÷ 0,18 × 1,05 ra 140,00000000000003). */
const EPSILON = 1e-9;

/** Gần một số nguyên trong sai số thì lấy số nguyên đó, để làm tròn lên không cộng nhầm một đơn vị. */
function snap(value: number): number {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= EPSILON * Math.max(1, Math.abs(value)) ? nearest : value;
}

/** Làm tròn lên số nguyên (AC 3): số viên, số hộp, số thùng, số bao. */
function ceilCount(value: number): number {
  if (!(value > 0)) return 0;
  return Math.ceil(snap(value));
}

/** Bỏ sai số dấu phẩy động của diện tích, thể tích hiện ra: 4,2 × 3,6 = 15,12, không phải 15,120000000000001. */
function tidy(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

const positive = (value: number | undefined): number => (value !== undefined && value > 0 ? value : 0);

/** Lát gạch nền (dài × rộng) hoặc ốp tường (tổng chiều dài tường × chiều cao, trừ cửa). */
export type TileInput = {
  /** Nền: chiều dài. Tường: tổng chiều dài các mặt tường cần ốp. */
  length: number;
  /** Nền: chiều rộng. Tường: chiều cao ốp. */
  width: number;
  /** Diện tích cửa, ô thoáng không ốp (AC 5). */
  openingsArea?: number;
  /** Kích thước một viên gạch, mét (60 cm = 0,6). */
  tileLengthM: number;
  tileWidthM: number;
  /** Hao hụt cắt gạch, tỷ lệ thập phân (0,05 = 5%). */
  wasteRate: number;
  /** Số viên mỗi hộp. */
  tilesPerBox: number;
  /** Giá một hộp, số nguyên đồng. */
  boxPrice?: number;
};

export type TileResult = {
  /** Diện tích nền hoặc tường, chưa trừ cửa. */
  area: number;
  /** Diện tích cần lát, ốp sau khi trừ cửa. */
  netArea: number;
  /** Diện tích cửa lớn hơn diện tích tường: không tính, cần nhập lại (AC 5). */
  openingsInvalid: boolean;
  /** Số viên kể cả hao hụt, làm tròn lên (AC 1, AC 3). */
  tiles: number;
  /** Số hộp, làm tròn lên (AC 3). */
  boxes: number;
  /** Số viên dư trong hộp cuối. */
  spare: number;
  /** Số hộp × giá hộp. */
  cost: number;
};

export function calcTiles(input: TileInput): TileResult {
  const area = tidy(positive(input.length) * positive(input.width));
  const openings = positive(input.openingsArea);
  const openingsInvalid = openings > area + EPSILON;
  const netArea = openingsInvalid ? 0 : Math.max(0, tidy(area - openings));
  const tileArea = positive(input.tileLengthM) * positive(input.tileWidthM);
  const tiles = tileArea > 0 ? ceilCount((netArea / tileArea) * (1 + positive(input.wasteRate))) : 0;
  const perBox = Math.floor(positive(input.tilesPerBox));
  const boxes = perBox > 0 ? ceilCount(tiles / perBox) : 0;
  return {
    area,
    netArea,
    openingsInvalid,
    tiles,
    boxes,
    spare: boxes > 0 ? boxes * perBox - tiles : 0,
    cost: roundMoney(boxes * positive(input.boxPrice)),
  };
}

export type PaintInput = {
  /** Diện tích tường: chu vi phòng × chiều cao. */
  wallArea: number;
  /** Diện tích cửa không sơn (AC 5). */
  openingsArea?: number;
  /** Số lớp sơn. */
  coats: number;
  /** Độ phủ: số m² một lít sơn phủ được cho một lớp. */
  coverageM2PerLitre: number;
  /** Số lít mỗi thùng (lon). */
  litresPerCan?: number;
  /** Giá một thùng, số nguyên đồng. */
  canPrice?: number;
};

export type PaintResult = {
  /** Diện tích cần sơn sau khi trừ cửa. */
  paintArea: number;
  openingsInvalid: boolean;
  /** Số lít cần, làm tròn lên đến 0,1 lít (AC 2). */
  litres: number;
  /** Số thùng, làm tròn lên (AC 3). */
  cans: number;
  /** Số thùng × giá thùng. */
  cost: number;
};

export function calcPaint(input: PaintInput): PaintResult {
  const wallArea = tidy(positive(input.wallArea));
  const openings = positive(input.openingsArea);
  const openingsInvalid = openings > wallArea + EPSILON;
  const paintArea = openingsInvalid ? 0 : Math.max(0, tidy(wallArea - openings));
  const coverage = positive(input.coverageM2PerLitre);
  const need = coverage > 0 ? (paintArea * Math.floor(positive(input.coats))) / coverage : 0;
  const perCan = positive(input.litresPerCan);
  const cans = perCan > 0 ? ceilCount(need / perCan) : 0;
  return { paintArea, openingsInvalid, litres: roundUpTenth(need), cans, cost: roundMoney(cans * positive(input.canPrice)) };
}

/** Đổ bê tông: dài × rộng × dày, cộng hao hụt, nhân cấp phối cho 1 m³. */
export type ConcreteInput = {
  length: number;
  width: number;
  /** Độ dày (sàn) hoặc chiều sâu (móng), mét. */
  thickness: number;
  /** Hao hụt bê tông, tỷ lệ thập phân. */
  wasteRate: number;
  /** Cấp phối cho 1 m³ bê tông: kg xi măng, m³ cát, m³ đá. */
  cementKgPerM3: number;
  sandM3PerM3: number;
  stoneM3PerM3: number;
  /** Khối lượng một bao xi măng, kg. */
  cementBagKg: number;
  /** Giá một bao xi măng, một m³ cát, một m³ đá; số nguyên đồng. */
  bagPrice?: number;
  sandPrice?: number;
  stonePrice?: number;
};

export type ConcreteResult = {
  /** Thể tích bê tông kể cả hao hụt, m³. */
  volume: number;
  /** Số bao xi măng, làm tròn lên (AC 3). */
  cementBags: number;
  /** Cát và đá, m³, làm tròn lên đến 0,1 m³. */
  sandM3: number;
  stoneM3: number;
  /** Tiền xi măng, cát, đá. */
  cost: number;
};

export function calcConcrete(input: ConcreteInput): ConcreteResult {
  const exact = positive(input.length) * positive(input.width) * positive(input.thickness) * (1 + positive(input.wasteRate));
  const volume = tidy(exact);
  const bagKg = positive(input.cementBagKg);
  const cementBags = bagKg > 0 ? ceilCount((exact * positive(input.cementKgPerM3)) / bagKg) : 0;
  const sandM3 = roundUpTenth(exact * positive(input.sandM3PerM3));
  const stoneM3 = roundUpTenth(exact * positive(input.stoneM3PerM3));
  const cost =
    roundMoney(cementBags * positive(input.bagPrice)) + roundMoney(sandM3 * positive(input.sandPrice)) + roundMoney(stoneM3 * positive(input.stonePrice));
  return { volume, cementBags, sandM3, stoneM3, cost };
}

/** Làm tròn lên đến 0,1: 6,67 → 6,7; 10 → 10. */
function roundUpTenth(value: number): number {
  return ceilCount(value * 10) / 10;
}

/** Số đã nhập của một việc, theo đơn vị người thợ quen dùng: mét, cm cho cỡ gạch và độ dày, tỷ lệ thập phân. */
export type TileJob = {
  kind: 'floor' | 'wall';
  /** Nền: dài. Tường: tổng chiều dài tường. */
  length: number;
  /** Nền: rộng. Tường: chiều cao ốp. */
  width: number;
  openingsArea: number;
  tileLengthCm: number;
  tileWidthCm: number;
  wasteRate: number;
  tilesPerBox: number;
  boxPrice: number;
};
export type PaintJob = {
  kind: 'paint';
  /** Chu vi phòng (tổng chiều dài các mặt tường), mét. */
  perimeter: number;
  height: number;
  openingsArea: number;
  coats: number;
  coverageM2PerLitre: number;
  litresPerCan: number;
  canPrice: number;
};
export type ConcreteJob = Omit<ConcreteInput, 'thickness'> & { kind: 'concrete'; thicknessCm: number };
export type Job = TileJob | PaintJob | ConcreteJob;

/** Một dòng vật tư cần mua, theo đơn vị bán. */
export type MaterialLine = { material: 'tiles' | 'paint' | 'cement' | 'sand' | 'stone'; quantity: number; unitPrice: number; cost: number };

export type JobResult =
  | { kind: 'floor' | 'wall'; result: TileResult; lines: MaterialLine[]; cost: number; openingsInvalid: boolean; ready: boolean }
  | { kind: 'paint'; result: PaintResult; lines: MaterialLine[]; cost: number; openingsInvalid: boolean; ready: boolean }
  | { kind: 'concrete'; result: ConcreteResult; lines: MaterialLine[]; cost: number; openingsInvalid: false; ready: boolean };

const CM_PER_M = 100;

/** Tính một việc từ số đã nhập; `lines` là các dòng vật tư đã làm tròn theo đơn vị bán, dùng cho Báo giá. */
export function calcJob(job: Job): JobResult {
  switch (job.kind) {
    case 'floor':
    case 'wall': {
      const result = calcTiles({ ...job, tileLengthM: job.tileLengthCm / CM_PER_M, tileWidthM: job.tileWidthCm / CM_PER_M });
      const lines: MaterialLine[] = [{ material: 'tiles', quantity: result.boxes, unitPrice: job.boxPrice, cost: result.cost }];
      return { kind: job.kind, result, lines, cost: result.cost, openingsInvalid: result.openingsInvalid, ready: result.boxes > 0 };
    }
    case 'paint': {
      const result = calcPaint({ ...job, wallArea: positive(job.perimeter) * positive(job.height) });
      const lines: MaterialLine[] = [{ material: 'paint', quantity: result.cans, unitPrice: job.canPrice, cost: result.cost }];
      return { kind: 'paint', result, lines, cost: result.cost, openingsInvalid: result.openingsInvalid, ready: result.cans > 0 };
    }
    case 'concrete': {
      const result = calcConcrete({ ...job, thickness: job.thicknessCm / CM_PER_M });
      const lines: MaterialLine[] = [
        { material: 'cement', quantity: result.cementBags, unitPrice: positive(job.bagPrice), cost: roundMoney(result.cementBags * positive(job.bagPrice)) },
        { material: 'sand', quantity: result.sandM3, unitPrice: positive(job.sandPrice), cost: roundMoney(result.sandM3 * positive(job.sandPrice)) },
        { material: 'stone', quantity: result.stoneM3, unitPrice: positive(job.stonePrice), cost: roundMoney(result.stoneM3 * positive(job.stonePrice)) },
      ];
      return { kind: 'concrete', result, lines, cost: result.cost, openingsInvalid: false, ready: result.cementBags > 0 };
    }
  }
}

/** Tổng tiền vật tư của nhiều việc, nhiều phòng trong một dự toán. */
export function estimateCost(results: readonly JobResult[]): number {
  return results.reduce((sum, item) => sum + item.cost, 0);
}
