// Nhập tay toàn bộ dữ liệu mẫu vào dự án trống phải cho đúng kết quả của dự án mẫu.
import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject } from '../constants/defaults';
import { getAt, setAt } from '../state/paths';
import type { Calculation } from './calculations';
import { calculateProject } from './calculations';

/** Đường dẫn các trường lá khác nhau giữa hai đầu vào. */
function differences(a: unknown, b: unknown, path = ''): string[] {
  if (Object.is(a, b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((key) =>
      differences((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], path ? `${path}.${key}` : key),
    );
  }
  return [path];
}

/** Trường không nằm trên hàng bảng tính mà nhập ở trang Tổng quan hoặc Drawer thành phần tuyến. */
const ENTERED_ELSEWHERE = /^(info\.(projectName|floors|basements|floorHeight)|cold\.routes\.\d+\.(floorFrom|floorTo|extra\.\w+))$/;

function editablePaths(calculation: Calculation): Set<string> {
  const rows = Object.values(calculation.sheets).flatMap((sheet) => [
    ...sheet.rows,
    ...sheet.lines.flatMap((line) => Object.values(line.cells)),
  ]);
  return new Set(rows.flatMap((row) => (row.path ? [row.path] : [])));
}

function nonFinite(value: unknown): boolean {
  if (typeof value === 'number') return !Number.isFinite(value);
  return value !== null && typeof value === 'object' && Object.values(value).some(nonFinite);
}

describe('nhập tay vào dự án trống', () => {
  const sample = createSampleProject();
  const paths = differences(createEmptyProject(), sample);

  it('mọi trường của dữ liệu mẫu đều có chỗ nhập', () => {
    const editable = editablePaths(calculateProject(createEmptyProject()));
    expect(paths.filter((path) => !editable.has(path) && !ENTERED_ELSEWHERE.test(path))).toEqual([]);
  });

  it('nhập lần lượt từng trường: không có NaN, cuối cùng ra đúng kết quả dự án mẫu', () => {
    let project = createEmptyProject();
    expect(nonFinite(calculateProject(project))).toBe(false);
    for (const path of paths) {
      project = setAt(project, path, getAt(sample, path));
      expect(nonFinite(calculateProject(project)), path).toBe(false);
    }
    expect(calculateProject(project)).toEqual(calculateProject(sample));
    // Tính lại toàn dự án sau từng trường nên chậm hơn hẳn các bài khác khi máy bận.
  }, 30_000);
});
