import { describe, expect, it } from 'vitest';
import { ceiling, mround, round, roundUp } from './excelMath';

describe('hàm làm tròn kiểu Excel', () => {
  it('ROUNDUP không bị sai số dấu phẩy động đẩy lên', () => {
    expect(roundUp(10.000000000000002, 0)).toBe(10);
    expect(roundUp((0.1 + 0.2) * 100, 0)).toBe(30);
    expect(roundUp(10.01, 0)).toBe(11);
    expect(roundUp(314.508, -1)).toBe(320);
    expect(roundUp(70, -1)).toBe(70);
    expect(roundUp(1.2301, 2)).toBe(1.24);
    expect(roundUp(-1.2, 0)).toBe(-2);
    expect(roundUp(0, 0)).toBe(0);
  });

  it('ROUND, CEILING, MROUND', () => {
    expect(round(2.675, 2)).toBe(2.68);
    expect(ceiling(68.62, 10)).toBe(70);
    expect(ceiling(70.00000000000001, 10)).toBe(70);
    expect(mround(140, 50)).toBe(150);
    expect(mround(125, 50)).toBe(150);
    expect(mround(120, 50)).toBe(100);
  });
});
