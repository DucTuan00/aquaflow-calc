// Dữ liệu trong file này được trích tự động từ workbook C.0 Database và đối chiếu lại bằng test
// (lookupTables.test.ts). Không sửa tay các bảng.
import type { DrainFixture, Fixture } from '../types/waterSystem';

export const DATABASE_META = {
  version: '1.0',
  source: 'Workbook Phụ lục C – C.0 Database, bản 22/12/2026',
  updatedAt: '2026-12-22',
} as const;

/** Vùng ô của từng bảng trong sheet "C.0 Database", giữ nguyên vị trí gốc khi xuất Excel. */
export const DATABASE_RANGES = {
  sheet: 'C.0 Database',
  ppr: '$AA$7:$AF$54',
  meterResistance: '$AG$7:$AH$17',
  meterLimits: '$AI$7:$AL$18',
} as const;

export interface PprPipe {
  name: string;
  outside: number;
  pn: number;
  thickness: number;
  inside: number;
}

export const PPR_PIPES: readonly PprPipe[] = [
  { name: 'Ống PPR D20 PN10', outside: 20, pn: 10, thickness: 2.3, inside: 15.4 },
  { name: 'Ống PPR D20 PN16', outside: 20, pn: 16, thickness: 2.8, inside: 14.4 },
  { name: 'Ống PPR D20 PN20', outside: 20, pn: 20, thickness: 3.4, inside: 13.2 },
  { name: 'Ống PPR D20 PN25', outside: 20, pn: 25, thickness: 4.1, inside: 11.8 },
  { name: 'Ống PPR D25 PN10', outside: 25, pn: 10, thickness: 2.3, inside: 20.4 },
  { name: 'Ống PPR D25 PN16', outside: 25, pn: 16, thickness: 3.5, inside: 18 },
  { name: 'Ống PPR D25 PN20', outside: 25, pn: 20, thickness: 4.2, inside: 16.6 },
  { name: 'Ống PPR D25 PN25', outside: 25, pn: 25, thickness: 5.1, inside: 14.8 },
  { name: 'Ống PPR D32 PN10', outside: 32, pn: 10, thickness: 2.9, inside: 26.2 },
  { name: 'Ống PPR D32 PN16', outside: 32, pn: 16, thickness: 4.4, inside: 23.2 },
  { name: 'Ống PPR D32 PN20', outside: 32, pn: 20, thickness: 5.4, inside: 21.2 },
  { name: 'Ống PPR D32 PN25', outside: 32, pn: 25, thickness: 6.5, inside: 19 },
  { name: 'Ống PPR D40 PN10', outside: 40, pn: 10, thickness: 3.7, inside: 32.6 },
  { name: 'Ống PPR D40 PN16', outside: 40, pn: 16, thickness: 5.5, inside: 29 },
  { name: 'Ống PPR D40 PN20', outside: 40, pn: 20, thickness: 6.7, inside: 26.6 },
  { name: 'Ống PPR D40 PN25', outside: 40, pn: 25, thickness: 8.1, inside: 23.8 },
  { name: 'Ống PPR D50 PN10', outside: 50, pn: 10, thickness: 4.6, inside: 40.8 },
  { name: 'Ống PPR D50 PN16', outside: 50, pn: 16, thickness: 6.9, inside: 36.2 },
  { name: 'Ống PPR D50 PN20', outside: 50, pn: 20, thickness: 8.3, inside: 33.4 },
  { name: 'Ống PPR D50 PN25', outside: 50, pn: 25, thickness: 10.1, inside: 29.8 },
  { name: 'Ống PPR D63 PN10', outside: 63, pn: 10, thickness: 5.8, inside: 51.4 },
  { name: 'Ống PPR D63 PN16', outside: 63, pn: 16, thickness: 8.6, inside: 45.8 },
  { name: 'Ống PPR D63 PN20', outside: 63, pn: 20, thickness: 10.5, inside: 42 },
  { name: 'Ống PPR D63 PN25', outside: 63, pn: 25, thickness: 12.7, inside: 37.6 },
  { name: 'Ống PPR D75 PN10', outside: 75, pn: 10, thickness: 6.8, inside: 61.4 },
  { name: 'Ống PPR D75 PN16', outside: 75, pn: 16, thickness: 10.3, inside: 54.4 },
  { name: 'Ống PPR D75 PN20', outside: 75, pn: 20, thickness: 12.5, inside: 50 },
  { name: 'Ống PPR D75 PN25', outside: 75, pn: 25, thickness: 15.1, inside: 44.8 },
  { name: 'Ống PPR D90 PN10', outside: 90, pn: 10, thickness: 8.2, inside: 73.6 },
  { name: 'Ống PPR D90 PN16', outside: 90, pn: 16, thickness: 12.3, inside: 65.4 },
  { name: 'Ống PPR D90 PN20', outside: 90, pn: 20, thickness: 15, inside: 60 },
  { name: 'Ống PPR D90 PN25', outside: 90, pn: 25, thickness: 18.1, inside: 53.8 },
  { name: 'Ống PPR D110 PN10', outside: 110, pn: 10, thickness: 10, inside: 90 },
  { name: 'Ống PPR D110 PN16', outside: 110, pn: 16, thickness: 15.1, inside: 79.8 },
  { name: 'Ống PPR D110 PN20', outside: 110, pn: 20, thickness: 18.3, inside: 73.4 },
  { name: 'Ống PPR D110 PN25', outside: 110, pn: 25, thickness: 22.1, inside: 65.8 },
  { name: 'Ống PPR D125 PN10', outside: 125, pn: 10, thickness: 11.4, inside: 102.2 },
  { name: 'Ống PPR D125 PN16', outside: 125, pn: 16, thickness: 17.1, inside: 90.8 },
  { name: 'Ống PPR D125 PN20', outside: 125, pn: 20, thickness: 20.8, inside: 83.4 },
  { name: 'Ống PPR D125 PN25', outside: 125, pn: 25, thickness: 25.1, inside: 74.8 },
  { name: 'Ống PPR D140 PN10', outside: 140, pn: 10, thickness: 12.7, inside: 114.6 },
  { name: 'Ống PPR D140 PN16', outside: 140, pn: 16, thickness: 19.2, inside: 101.6 },
  { name: 'Ống PPR D140 PN20', outside: 140, pn: 20, thickness: 23.3, inside: 93.4 },
  { name: 'Ống PPR D140 PN25', outside: 140, pn: 25, thickness: 28.1, inside: 83.8 },
  { name: 'Ống PPR D160 PN10', outside: 160, pn: 10, thickness: 14.6, inside: 130.8 },
  { name: 'Ống PPR D160 PN16', outside: 160, pn: 16, thickness: 21.9, inside: 116.2 },
  { name: 'Ống PPR D160 PN20', outside: 160, pn: 20, thickness: 26.6, inside: 106.8 },
  { name: 'Ống PPR D160 PN25', outside: 160, pn: 25, thickness: 32.1, inside: 95.8 },
];

export const METER_RESISTANCE: readonly { dn: string; s: number }[] = [
  { dn: 'DN15', s: 14.4 },
  { dn: 'DN20', s: 5.1 },
  { dn: 'DN25', s: 3.5 },
  { dn: 'DN32', s: 1.3 },
  { dn: 'DN40', s: 0.32 },
  { dn: "DN50 '", s: 0.265 },
  { dn: 'DN50', s: 0.265 },
  { dn: 'DN80', s: 0.00207 },
  { dn: 'DN100', s: 0.00675 },
  { dn: 'DN150', s: 0.00013 },
  { dn: 'DN200', s: 0.0000453 },
];

/** Lưu lượng đặc trưng, lớn nhất, nhỏ nhất của đồng hồ (m³/ngày). */
export const METER_LIMITS: readonly { dn: string; nominal: number; max: number; min: number }[] = [
  { dn: 'DN15', nominal: 1, max: 6, min: 0.96 },
  { dn: 'DN20', nominal: 1.6, max: 10, min: 1.44 },
  { dn: 'DN25', nominal: 2.5, max: 14, min: 1.92 },
  { dn: 'DN32', nominal: 4, max: 20, min: 2.52 },
  { dn: 'DN40', nominal: 6.3, max: 40, min: 4.08 },
  { dn: 'DN50', nominal: 10, max: 60, min: 5.28 },
  { dn: 'DN50', nominal: 15, max: 140, min: 72 },
  { dn: 'DN80', nominal: 45, max: 500, min: 144 },
  { dn: 'DN100', nominal: 75, max: 880, min: 192 },
  { dn: 'DN150', nominal: 160, max: 2000, min: 240 },
  { dn: 'DN200', nominal: 165, max: 3400, min: 432 },
  { dn: 'DN250', nominal: 410, max: 5200, min: 1200 },
];

/** Hệ số βmax theo số dân (nghìn người). */
export const BETA_MAX: readonly { thousandPeople: number; betaMax: number }[] = [
  { thousandPeople: 0.1, betaMax: 4.5 },
  { thousandPeople: 0.15, betaMax: 4 },
  { thousandPeople: 0.2, betaMax: 3.5 },
  { thousandPeople: 0.3, betaMax: 3 },
  { thousandPeople: 0.5, betaMax: 2.5 },
  { thousandPeople: 0.75, betaMax: 2.2 },
  { thousandPeople: 1, betaMax: 2 },
  { thousandPeople: 2, betaMax: 1.8 },
  { thousandPeople: 4, betaMax: 1.6 },
  { thousandPeople: 6, betaMax: 1.4 },
  { thousandPeople: 10, betaMax: 1.3 },
  { thousandPeople: 20, betaMax: 1.2 },
  { thousandPeople: 50, betaMax: 1.15 },
  { thousandPeople: 100, betaMax: 1.1 },
  { thousandPeople: 300, betaMax: 1.05 },
  { thousandPeople: 1000, betaMax: 1 },
];

/** Số dân lớn nhất (nghìn người) mà công thức βmax của workbook nội suy. */
export const BETA_FORMULA_LIMIT = 20;

/** Trị số a theo tiêu chuẩn dùng nước (l/người.ngày), lấy từ công thức cột N của C.4. */
export const A_BY_RATE: readonly { rate: number; a: number }[] = [
  { rate: 100, a: 2.2 },
  { rate: 125, a: 2.16 },
  { rate: 150, a: 2.15 },
  { rate: 200, a: 2.14 },
  { rate: 250, a: 2.05 },
  { rate: 300, a: 2 },
  { rate: 350, a: 1.9 },
  { rate: 400, a: 1.85 },
];

/** Trị số K theo tổng đương lượng, lấy từ công thức cột O của C.4. */
export const K_BY_LOAD: readonly { maxLoad: number; k: number }[] = [
  { maxLoad: 300, k: 0.002 },
  { maxLoad: 500, k: 0.003 },
  { maxLoad: 800, k: 0.004 },
  { maxLoad: 1200, k: 0.005 },
];
export const K_ABOVE_LAST = 0.006;

/** Đương lượng cấp nước của thiết bị (C.4 hàng 5). */
export const SUPPLY_EQUIVALENTS: Readonly<Record<Fixture, number>> = { lavabo: 0.33, shower: 0.67, bath: 1, sink: 1, urinal: 0.17, toilet: 0.5, tap: 1, washer: 1 };

/** Đương lượng thoát nước của thiết bị (C.5 cột E). */
export const DRAIN_UNITS: Readonly<Record<DrainFixture, number>> = { toilet: 3.5, urinal: 4, lavabo: 1, shower: 3, washer: 3, sink: 2 };

export interface DrainSizeRow {
  size: number;
  stack: number | null;
  horizontal: number | null;
  vent: number | null;
}

/** Bảng 7-5: tổng đương lượng cho phép theo cỡ ống (mm). Ô trống = không có dữ liệu. */
export const DRAIN_TABLE: readonly DrainSizeRow[] = [
  { size: 32, stack: 1, horizontal: 1, vent: 1 },
  { size: 38, stack: 2, horizontal: 1, vent: 8 },
  { size: 50, stack: 16, horizontal: 8, vent: 24 },
  { size: 64, stack: 32, horizontal: 14, vent: 48 },
  { size: 76, stack: 48, horizontal: 35, vent: 84 },
  { size: 100, stack: 256, horizontal: 216, vent: 256 },
  { size: 125, stack: 600, horizontal: 428, vent: 600 },
  { size: 155, stack: 1380, horizontal: 720, vent: 1380 },
  { size: 200, stack: 3600, horizontal: 2640, vent: 3600 },
  { size: 250, stack: 5600, horizontal: 4680, vent: null },
  { size: 300, stack: 8400, horizontal: 8200, vent: null },
];

export interface StormCapacityRow {
  /** Cột của bảng cục bộ X8:AH12 trên sheet C.6. */
  column: string;
  dn: number;
  funnel: number | null;
  stack: number | null;
  horizontal1: number | null;
  horizontal2: number | null;
}

/** Năng lực thiết bị thoát mưa (l/s), đúng bảng mà công thức C.6 tham chiếu. */
export const STORM_CAPACITY: readonly StormCapacityRow[] = [
  { column: 'AB', dn: 80, funnel: 5, stack: 10, horizontal1: 2.1, horizontal2: 3 },
  { column: 'AC', dn: 100, funnel: 12, stack: 20, horizontal1: 4.9, horizontal2: 6.9 },
  { column: 'AD', dn: 125, funnel: 23.5, stack: 35, horizontal1: 8.8, horizontal2: 12.4 },
  { column: 'AE', dn: 150, funnel: 35, stack: 50, horizontal1: 14, horizontal2: 19.8 },
  { column: 'AF', dn: 200, funnel: 50, stack: 80, horizontal1: 30.2, horizontal2: 42.7 },
  { column: 'AG', dn: 225, funnel: null, stack: null, horizontal1: 42.3, horizontal2: 60 },
  { column: 'AH', dn: 250, funnel: null, stack: null, horizontal1: 54.3, horizontal2: 76.6 },
];

// ----- Quy ước tra bảng (không phải dữ liệu trích) -----

/** Cỡ ống bảng 7-5 quy đổi sang đường kính ngoài ống uPVC có trên thị trường. */
export const DRAIN_SIZE_TO_UPVC: Readonly<Record<number, number>> = {
  32: 40, 38: 50, 50: 63, 64: 75, 76: 90, 100: 110, 125: 140, 155: 160, 200: 200, 250: 250, 300: 315,
};

/**
 * Đường kính ngoài nhỏ nhất (mm) của ống thoát: ống đứng có xí hoặc tiểu, ống đứng nước xám
 * (rửa, máy giặt, bếp) và ống ngang có thoát xí. Ống ngang còn lại và ống thông hơi không giới hạn.
 */
export const MIN_DRAIN_SIZE = { blackWaterStack: 110, greyWaterStack: 90, toiletHorizontal: 110 } as const;

/** DN dùng năng lực của cột khác trong bảng thoát mưa, đúng như workbook. */
export const STORM_DN_ALIAS: Readonly<Record<number, number>> = { 50: 80, 60: 80, 65: 80, 75: 80, 110: 100 };

export const STORM_DN_OPTIONS: readonly number[] = [50, 60, 65, 75, 80, 100, 110, 125, 150, 200, 225, 250];

export type StormDeviceType = 'funnel' | 'stack' | 'horizontal';

export function stormCapacityRow(dn: number): StormCapacityRow | undefined {
  const key = STORM_DN_ALIAS[dn] ?? dn;
  return STORM_CAPACITY.find((row) => row.dn === key);
}

export function stormCapacityKey(type: StormDeviceType, slope: 1 | 2): 'funnel' | 'stack' | 'horizontal1' | 'horizontal2' {
  if (type !== 'horizontal') return type;
  return slope === 2 ? 'horizontal2' : 'horizontal1';
}

/** Năng lực một thiết bị (l/s); null nếu bảng không có dữ liệu cho DN đó. */
export function stormCapacity(type: StormDeviceType, dn: number, slope: 1 | 2 = 1): number | null {
  // Workbook chỉ quy đổi DN nhỏ cho phễu và ống đứng; ống ngang nhỏ hơn DN80 không có dữ liệu.
  if (type === 'horizontal' && dn < 80) return null;
  return stormCapacityRow(dn)?.[stormCapacityKey(type, slope)] ?? null;
}

/** Tra đúng theo tên, lấy dòng đầu tiên khớp như VLOOKUP(..., FALSE). */
export function findMeter(dn: string): { s: number; nominal: number; max: number; min: number } | null {
  const resistance = METER_RESISTANCE.find((row) => row.dn === dn);
  const limits = METER_LIMITS.find((row) => row.dn === dn);
  if (!resistance || !limits) return null;
  return { s: resistance.s, nominal: limits.nominal, max: limits.max, min: limits.min };
}

/** Các cỡ đồng hồ có đủ cả sức cản lẫn lưu lượng min/max. */
export const METER_OPTIONS: readonly string[] = [...new Set(METER_LIMITS.map((row) => row.dn))].filter(
  (dn) => findMeter(dn) !== null,
);

export const PPR_PN_OPTIONS: readonly number[] = [...new Set(PPR_PIPES.map((pipe) => pipe.pn))];

/** Danh mục ống PPR cùng áp lực, sắp theo đường kính ngoài tăng dần. */
export function pprPipes(pn: number): PprPipe[] {
  return PPR_PIPES.filter((pipe) => pipe.pn === pn).sort((x, y) => x.outside - y.outside);
}
