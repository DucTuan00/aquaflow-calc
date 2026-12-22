// Cách nhập của từng trường theo đường dẫn: kiểu ô, danh sách chọn, hướng dẫn nhập.
import { getAt } from '../../state/paths';
import { DRAIN_SIZE_TO_UPVC, METER_OPTIONS, PPR_PN_OPTIONS, pprPipes } from '../../engine/lookupTables';
import type { ProjectInput } from '../../types/waterSystem';

export interface FieldMeta {
  kind: 'number' | 'text' | 'select';
  options?: { value: string | number; label: string }[];
  /** Được phép bỏ chọn. */
  clearable?: boolean;
  hint: string;
  placeholder?: string;
}

const INTEGER = /(\.units|\.people|\.running|\.standby|\.pumpCount|\.roofTankCount|\.multiplier|\.manualCount|\.floorFrom|\.floorTo|\.floors|\.basements|\.extra\.\w+)$/;

const list = <T extends string | number>(values: readonly T[], label: (value: T) => string = String) =>
  values.map((value) => ({ value, label: label(value) }));

export function fieldMeta(path: string, input: ProjectInput): FieldMeta {
  if (path === 'tank.meterDN') {
    return { kind: 'select', options: list(METER_OPTIONS), clearable: true, hint: 'Chọn cỡ đồng hồ trong danh mục' };
  }
  if (path === 'pump.booster.sourceRouteId') {
    return {
      kind: 'select',
      options: input.cold.routes.map((route) => ({ value: route.id, label: route.name })),
      clearable: true,
      hint: 'Chọn tuyến của C.4',
    };
  }
  if (/^cold\..*\.material$/.test(path)) {
    return { kind: 'select', options: list(['PPR']), hint: 'Database chỉ có ống PPR' };
  }
  if (/^cold\..*\.pn$/.test(path)) {
    return { kind: 'select', options: list(PPR_PN_OPTIONS, (pn) => `PN${pn}`), hint: '' };
  }
  if (/^cold\..*\.sizeOverride$/.test(path)) {
    const pn = getAt(input, path.replace(/sizeOverride$/, 'pn')) as number | null;
    return {
      kind: 'select',
      options: pn === null ? [] : list(pprPipes(pn).map((pipe) => pipe.outside), (d) => `D${d}`),
      hint: '',
    };
  }
  if (/^drainage\..*\.sizeOverride$/.test(path)) {
    return { kind: 'select', options: list(Object.values(DRAIN_SIZE_TO_UPVC), (d) => `D${d}`), hint: '' };
  }
  if (/(\.material|\.pn|\.name|\.note)$/.test(path) && !/^drainage\..*\.pn$/.test(path)) {
    return { kind: 'text', hint: '' };
  }
  // Hướng dẫn chung (dấu thập phân) ghi một lần cạnh chú giải màu, không lặp ở từng trường.
  return { kind: 'number', hint: INTEGER.test(path) ? 'Nhập số nguyên' : '', placeholder: path.endsWith('.shifts') ? '1' : undefined };
}
