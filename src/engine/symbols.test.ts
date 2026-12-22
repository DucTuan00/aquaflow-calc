// Trong một công thức hiển thị, hai đại lượng khác nhau không được mang cùng ký hiệu.
import { describe, expect, it, vi } from 'vitest';
import { createSampleProject } from '../constants/defaults';
import { calculateProject } from './calculations';
import { SheetBuilder } from './rows';
import { extendedProject } from './testProjects';

const nameOf = (row: { symbol: string; label: string }) => row.symbol || row.label;

function collisions(project: ReturnType<typeof createSampleProject>): string[] {
  const spy = vi.spyOn(SheetBuilder.prototype, 'calc');
  calculateProject(project);
  const found = new Set<string>();
  spy.mock.calls.forEach(([spec], index) => {
    const result = spy.mock.results[index].value as { key: string; symbol: string; unit: string };
    const deps = (spec.deps ?? {}) as Record<string, { key: string; symbol: string; label: string; unit: string }>;
    const used = [...(spec.formula ?? '').matchAll(/\{(\w+)\}/g)].flatMap(([, key]) => (deps[key] ? [deps[key]] : []));
    for (const row of used) {
      const twin = used.find((other) => other.key !== row.key && nameOf(other) === nameOf(row));
      if (twin) found.add(`${result.key}: ${[row.key, twin.key].sort().join(' và ')} cùng là "${nameOf(row)}"`);
      // Đổi đơn vị của cùng một đại lượng được giữ ký hiệu; cùng đơn vị mà khác ô thì không.
      if (result.symbol && result.symbol === nameOf(row) && result.unit === row.unit) {
        found.add(`${result.key}: kết quả và ${row.key} cùng là "${result.symbol}"`);
      }
    }
  });
  spy.mockRestore();
  return [...found];
}

describe('ký hiệu trong công thức hiển thị', () => {
  it('dự án mẫu', () => expect(collisions(createSampleProject())).toEqual([]));
  it('dự án mở rộng', () => expect(collisions(extendedProject())).toEqual([]));
});
