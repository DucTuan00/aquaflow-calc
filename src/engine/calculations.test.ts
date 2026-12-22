import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUT, SAMPLE_INPUT } from '../constants/defaults';
import type { WaterSystemInput } from '../types/waterSystem';
import {
  buildResultRows,
  buildSchematicData,
  calculatePrvCount,
  calculateWaterSystem,
} from './calculations';
import { selectDrainageDN, selectSupplyDN } from './lookupTables';
import { validateInput } from './validation';

describe('calculateWaterSystem', () => {
  it('khớp giá trị kỳ vọng với thông số mặc định', () => {
    const r = calculateWaterSystem(DEFAULT_INPUT);
    expect(r.population).toBe(80);
    expect(r.avgDailyDemand).toBeCloseTo(12, 10);
    expect(r.maxDailyDemand).toBeCloseTo(14.4, 10);
    expect(r.maxHourlyDemand).toBeCloseTo(1.08, 10);
    expect(r.designFlow).toBeCloseTo(0.3, 10);
    expect(r.undergroundTankVolume).toBeCloseTo(14.4, 10);
    expect(r.roofTankVolume).toBeCloseTo(2.4, 10);
    expect(r.pumpFlow).toBeCloseTo(1.08, 10);
    expect(r.staticHead).toBeCloseTo(24.8, 10);
    expect(r.pumpHead).toBeCloseTo(29.28, 10);
    expect(r.pumpPower).toBeCloseTo(0.13257, 5);
    expect(r.calcDiameter).toBeCloseTo(15.96, 2);
    expect(r.dischargeDN).toBe(20);
    expect(r.supplyRiserDN).toBe(20);
    expect(r.drainageFlow).toBeCloseTo(1.9, 10);
    expect(r.drainageDN).toBe(100);
    expect(r.septicVolume).toBeCloseTo(10.8, 10);
    expect(r.prvCount).toBe(0);
  });

  it('khớp giá trị kỳ vọng với dữ liệu mẫu', () => {
    const r = calculateWaterSystem(SAMPLE_INPUT);
    expect(r.population).toBe(480);
    expect(r.avgDailyDemand).toBeCloseTo(86.4, 10);
    expect(r.maxDailyDemand).toBeCloseTo(108, 10);
    expect(r.maxHourlyDemand).toBeCloseTo(7.65, 10);
    expect(r.designFlow).toBeCloseTo(2.125, 10);
    expect(r.undergroundTankVolume).toBeCloseTo(108, 10);
    expect(r.roofTankVolume).toBeCloseTo(18, 10);
    expect(r.staticHead).toBeCloseTo(62.8, 10);
    expect(r.pumpHead).toBeCloseTo(71.08, 10);
    expect(r.pumpPower).toBeCloseTo(2.2796, 4);
    expect(r.calcDiameter).toBeCloseTo(42.47, 2);
    expect(r.dischargeDN).toBe(50);
    expect(r.supplyRiserDN).toBe(50);
    expect(r.drainageFlow).toBeCloseTo(3.725, 10);
    expect(r.drainageDN).toBe(100);
    expect(r.septicVolume).toBeCloseTo(81, 10);
    expect(r.prvCount).toBe(1);
  });

  it.each([
    [3, 0],
    [10, 0],
    [11, 1],
    [20, 1],
    [21, 2],
    [30, 2],
  ])('số van giảm áp với %i tầng là %i', (floors, count) => {
    expect(calculatePrvCount(floors)).toBe(count);
  });
});

describe('bảng tra DN', () => {
  it('chọn DN cấp nhỏ nhất >= d và chặn ở cỡ lớn nhất', () => {
    expect(selectSupplyDN(1)).toBe(15);
    expect(selectSupplyDN(20)).toBe(20);
    expect(selectSupplyDN(20.01)).toBe(25);
    expect(selectSupplyDN(9999)).toBe(600);
  });

  it('chọn DN thoát theo khả năng tải', () => {
    expect(selectDrainageDN(4)).toBe(100);
    expect(selectDrainageDN(4.01)).toBe(125);
    expect(selectDrainageDN(9999)).toBe(500);
  });
});

describe('buildResultRows và buildSchematicData', () => {
  const result = calculateWaterSystem(SAMPLE_INPUT);

  it('đánh số liên tục và lấy đúng giá trị từ kết quả', () => {
    const rows = buildResultRows(result);
    expect(rows).toHaveLength(Object.keys(result).length);
    rows.forEach((row, index) => {
      expect(row.no).toBe(index + 1);
      expect(row.value).toBe(result[row.key]);
    });
  });

  it('liệt kê tầng từ dưới lên, đặt van cách mỗi 10 tầng từ trên xuống', () => {
    const data = buildSchematicData(SAMPLE_INPUT, result);
    expect(data.floors).toHaveLength(17);
    expect(data.floors[0]).toMatchObject({ label: 'Hầm B2', elevation: -6.8 });
    expect(data.floors[2]).toMatchObject({ label: 'Tầng 1', elevation: 0 });
    expect(data.roofElevation).toBeCloseTo(51, 10);
    expect(data.prvFloors).toEqual([5]);

    const tall: WaterSystemInput = { ...SAMPLE_INPUT, floors: 30 };
    expect(buildSchematicData(tall, calculateWaterSystem(tall)).prvFloors).toEqual([20, 10]);
  });
});

describe('validateInput', () => {
  it('chấp nhận thông số mặc định và mẫu', () => {
    expect(validateInput(DEFAULT_INPUT).success).toBe(true);
    expect(validateInput(SAMPLE_INPUT).success).toBe(true);
  });

  it.each<[keyof WaterSystemInput, unknown]>([
    ['floors', 2],
    ['floors', 31],
    ['basements', 4],
    ['floors', 5.5],
    ['basements', 1.5],
    ['apartmentsPerFloor', 2.2],
    ['floors', null],
    ['kHour', null],
    ['kDay', 1.6],
    ['waterStandard', Number.NaN],
    ['projectName', ''],
    ['projectName', '   '],
    ['projectName', 'a'.repeat(121)],
  ])('từ chối %s = %s', (field, value) => {
    const validation = validateInput({ ...DEFAULT_INPUT, [field]: value });
    expect(validation.success).toBe(false);
    if (!validation.success) {
      expect(Object.keys(validation.errors)).toEqual([field]);
      expect(validation.errors[field]).toBeTruthy();
    }
  });

  it('báo lỗi bằng tiếng Việt', () => {
    const validation = validateInput({ ...DEFAULT_INPUT, floors: null });
    expect(validation).toEqual({ success: false, errors: { floors: 'Vui lòng nhập số tầng nổi' } });
  });

  it.each([
    ['floors', 3],
    ['floors', 30],
    ['basements', 0],
    ['basements', 3],
  ])('chấp nhận biên %s = %i', (field, value) => {
    expect(validateInput({ ...DEFAULT_INPUT, [field]: value }).success).toBe(true);
  });
});
