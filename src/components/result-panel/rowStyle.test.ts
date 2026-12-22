import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import { fieldMeta } from '../input-panel/fieldMeta';
import { cellKind, displayKind } from './rowStyle';

const input = createSampleProject();
const rows = Object.values(calculateProject(input).sheets).flatMap((sheet) => sheet.rows);
const rowAt = (suffix: string) => rows.find((row) => row.path?.endsWith(suffix))!;

describe('cách hiện ô nhập', () => {
  it('số ca được để trống nên không hiện là bắt buộc nhập', () => {
    expect(cellKind(rowAt('.shifts'))).toBe('default');
    expect(cellKind(rowAt('.rate'))).toBe('input');
    expect(fieldMeta(rowAt('.shifts').path!, input).placeholder).toBe('1');
  });

  it('giá trị sửa được hiện ở bảng chỉ xem thì tô như ô liên kết', () => {
    const q5 = rowAt('storm.q5');
    expect(displayKind(q5)).toBe('default');
    expect(displayKind(q5, true)).toBe('linked');
  });

  it('không lặp hướng dẫn chung về dấu thập phân ở từng trường', () => {
    const hints = rows.filter((row) => row.path).map((row) => fieldMeta(row.path!, input).hint);
    expect(hints.filter((hint) => hint.includes('dấu phẩy') || hint === 'Chọn trong danh mục')).toEqual([]);
    expect(hints).toContain('Nhập số nguyên');
  });
});
