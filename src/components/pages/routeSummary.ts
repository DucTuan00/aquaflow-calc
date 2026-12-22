// Tóm tắt thiết bị của một tuyến C.4 trong một dòng chữ.
import { FIXTURES } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import type { CellValue, ColdRoute, Fixture } from '../../types/waterSystem';

export const SHORT_FIXTURES: Record<Fixture, string> = {
  lavabo: 'lavabo',
  shower: 'vòi sen',
  bath: 'bồn tắm',
  sink: 'chậu bếp',
  urinal: 'tiểu',
  toilet: 'xí',
  tap: 'vòi',
  washer: 'máy giặt',
};

/** Danh sách "số lượng + tên thiết bị", bỏ loại bằng 0 hoặc chưa nhập. */
export function fixtureSummary(counts: Partial<Record<Fixture, CellValue>>): string[] {
  return FIXTURES.flatMap((fixture) => {
    const count = counts[fixture];
    return typeof count === 'number' && count !== 0 ? [`${formatValue(count, 0)} ${SHORT_FIXTURES[fixture]}`] : [];
  });
}

/** Tuyến ghép: "13 × tên tuyến thành phần"; kèm thiết bị thêm. */
export function routeSummary(route: ColdRoute, routes: ColdRoute[]): string {
  const parts = route.components.map((component) => {
    const name = routes.find((item) => item.id === component.routeId)?.name ?? '?';
    return `${component.factor === null ? '?' : formatValue(component.factor, 2)} × ${name}`;
  });
  return [...parts, ...fixtureSummary(route.extra)].join(' · ') || 'Chưa có thiết bị';
}
