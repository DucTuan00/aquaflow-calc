// Phân chỗ các ô của từng mục: phần Nhập (gồm drawer Sửa), phần Kết quả, Hiệu chỉnh chuyên sâu,
// còn lại chỉ có trong "Xem chi tiết phép tính". Quy tắc: từ dự án trống, chỉ điền phần Nhập là ra
// đủ kết quả.
import type { Calculation } from '../../engine/calculations';
import { A_BY_RATE, DRAIN_TABLE } from '../../engine/lookupTables';
import { interpolateBeta } from '../../engine/sheets/c1Water';
import { choosePipe } from '../../engine/sheets/c4Cold';
import type { CalcRow, SheetId, SheetLine } from '../../types/waterSystem';

/** Trường nhập trong drawer "Sửa" của C.4–C.6 (không phải ô riêng của bảng tính). */
export const DRAWER_PATHS: RegExp[] = [
  /^cold\.routes\.\d+\.(name|floorFrom|floorTo|components\.\d+\.(routeId|factor)|extra\.\w+)$/,
  /^drainage\.groups\.\d+\.(name|type|items\.\d+\.(fixture|countSource|manualCount))$/,
  /^storm\.areas\.\d+\.(name|sourceId|multiplier|devices(\..*)?)$/,
];

/** Một đoạn ống ở phần Nhập của C.3: `inside` hoặc cặp `outside`/`wall` tùy cách nhập. */
export interface PipeCells {
  name: string;
  dn: string;
  inside: string;
  outside: string;
  wall: string;
  length: string;
}

export interface PumpGroup {
  title: string;
  fields: [cell: string, label: string][];
  pipes: PipeCells[];
}

export const PUMP_GROUPS: PumpGroup[] = [
  {
    title: 'Bơm chuyển lên mái',
    fields: [
      ['E10', 'Số két nước mái'],
      ['E18', 'Số bơm chạy cùng lúc'],
      ['E35', 'Chiều cao đẩy'],
    ],
    pipes: [
      { name: 'Ống đẩy', dn: 'E21', inside: 'E22', outside: 'G22', wall: 'H22', length: 'E26' },
      { name: 'Ống hút', dn: 'E28', inside: 'E29', outside: 'G29', wall: 'H29', length: 'E33' },
    ],
  },
  {
    title: 'Bơm tăng áp',
    fields: [
      ['G46', 'Tuyến được tăng áp'],
      ['E65', 'Chiều cao đẩy'],
    ],
    pipes: [
      { name: 'Ống đẩy', dn: 'E51', inside: 'E52', outside: 'G52', wall: 'H52', length: 'E56' },
      { name: 'Ống hút', dn: 'E58', inside: 'E59', outside: 'G59', wall: 'H59', length: 'E63' },
    ],
  },
];

const PUMP_CELLS = new Set(
  PUMP_GROUPS.flatMap((group) => [
    ...group.fields.map(([cell]) => cell),
    ...group.pipes.flatMap((pipe) => [pipe.dn, pipe.inside, pipe.outside, pipe.wall, pipe.length]),
  ]),
);

const lineOf = (lines: SheetLine[], row: CalcRow) => lines.find((line) => Object.values(line.cells).includes(row));

/** Tổng đương lượng mà loại ống nào cũng còn tự chọn được cỡ. */
const DRAIN_AUTO_LIMIT = Math.min(
  ...(['stack', 'horizontal', 'vent'] as const).map((type) => Math.max(...DRAIN_TABLE.map((row) => row[type] ?? 0))),
);

/**
 * Ô "tự tính" mà bảng tính không tự quyết được dù đã đủ số liệu: phải đưa ra phần Nhập, nếu không
 * người dùng không biết còn thiếu gì.
 */
export function needsManual(calculation: Calculation, row: CalcRow): boolean {
  const { sheets, parts } = calculation;
  if (row.key === parts.water.J22.key) {
    const people = sheets.c1.rows.find((item) => item.cell === 'G6')?.value;
    return typeof people === 'number' && people > 0 && interpolateBeta(people) === null;
  }
  if (row.sheet === 'c5') {
    const line = lineOf(sheets.c5.lines, row);
    if (!line || line.cells.I !== row) return false;
    const load = line.cells.F.value;
    // Vượt bảng 7-5 thì không tự chọn được; đã chọn tay cho tải lớn như vậy thì vẫn để tại dòng.
    return typeof load === 'number' && load > 0 && (row.value === null || (row.role === 'override' && load > DRAIN_AUTO_LIMIT));
  }
  if (row.sheet !== 'c4') return false;
  if (row.path === 'cold.aOverride') {
    const rate = parts.water.residentialRate.value;
    return row === totalLine(calculation).cells.N && typeof rate === 'number' && !A_BY_RATE.some((item) => item.rate === rate);
  }
  const line = lineOf(sheets.c4.lines, row);
  if (!line || line.cells.T !== row) return false;
  const q = line.cells.P.value;
  const pn = line.cells.U.value;
  return typeof q === 'number' && typeof pn === 'number' && choosePipe(q, pn) === null;
}

export const totalLine = (calculation: Calculation) => calculation.sheets.c4.lines.find((line) => line.id === 'TOTAL')!;

const SIMPLE_ROW: Record<SheetId, (row: CalcRow) => boolean> = {
  c1: (row) => /^water\.areas\.\d+\.(area|units|personsPerUnit|people|rate|shifts)$/.test(row.path!),
  c2: (row) => ['E9', 'E29', 'G28', 'E32'].includes(row.cell),
  c3: (row) => PUMP_CELLS.has(row.cell),
  c4: (row) => /^cold\.routes\.\d+\.extra\./.test(row.path!),
  c5: (row) => /\.(length|manualCount)$/.test(row.path!),
  c6: (row) => /\.(planArea|wallArea|multiplier)$/.test(row.path!),
  c7: (row) => row.cell === 'D9',
  c8: (row) => row.cell === 'D11',
};

/** Ô nhập của một mục hiện ở phần Nhập hoặc drawer Sửa. */
export function simpleInputs(calculation: Calculation, sheet: SheetId): CalcRow[] {
  return calculation.sheets[sheet].rows.filter(
    (row) => row.path !== null && (SIMPLE_ROW[sheet](row) || needsManual(calculation, row)),
  );
}

/** Ô sửa được còn lại: nằm trong Hiệu chỉnh chuyên sâu, mỗi trường một lần. */
export function advancedRows(calculation: Calculation, sheet: SheetId): CalcRow[] {
  const taken = new Set(simpleInputs(calculation, sheet).map((row) => row.path));
  // Trị số a dùng chung cho mọi tuyến C.4: chỉnh ở một chỗ, lấy từ dòng tổng.
  const rows =
    sheet === 'c4'
      ? [totalLine(calculation).cells.N, ...calculation.sheets.c4.rows]
      : calculation.sheets[sheet].rows;
  return rows.filter((row) => {
    if (row.path === null || taken.has(row.path)) return false;
    taken.add(row.path);
    return true;
  });
}

/** Ô kết quả của các bảng tính bố cục cố định. */
const FIXED_RESULTS = {
  c2: ['E12', 'E14', 'E16', 'E24', 'E27', 'F32', 'F35', 'F39'],
  c3: ['E12', 'E19', 'E43', 'F43', 'E49', 'E73', 'F73', 'E80', 'F80'],
  c7: ['D7', 'D8'],
  c8: ['D5', 'D10', 'D6'],
};

/** Ô hiện trên trang dưới dạng kết quả. */
export function resultKeys(calculation: Calculation, sheet: SheetId): Set<string> {
  const { lines } = calculation.sheets[sheet];
  const keysOf = (rows: (CalcRow | undefined)[]) => new Set(rows.flatMap((row) => (row ? [row.key] : [])));
  switch (sheet) {
    case 'c1': {
      const areas = lines.filter((line) => line.kind === 'item').map((line) => line.cells.J);
      const totals = lines.filter((line) => line.kind === 'section').flatMap((line) => Object.values(line.cells));
      return keysOf([...areas, ...totals, ...Object.values(waterFlows(calculation))]);
    }
    case 'c4':
      return keysOf(lines.flatMap((line) => [line.cells.P, line.cells.R, line.cells.T]));
    case 'c5':
      return keysOf(lines.filter((line) => line.kind === 'total').map((line) => line.cells.I));
    case 'c6': {
      const { areas, roofTotal } = calculation.parts.storm;
      const counts = [...areas, ...(roofTotal ? [roofTotal] : [])].flatMap((area) => area.devices.map((item) => item.count));
      return keysOf([...lines.map((line) => line.cells.H), ...counts]);
    }
    default:
      return new Set(FIXED_RESULTS[sheet].map((cell) => `${sheet}.${cell}`));
  }
}

/** Lưu lượng tổng hợp đưa ra trang C.1. Hàng giây nằm ngay dưới hàng giờ như trong bảng tính. */
export function waterFlows(calculation: Calculation) {
  const { J18, J23 } = calculation.parts.water;
  const hourly = calculation.sheets.c1.lines.find((line) => Object.values(line.cells).includes(J18))!;
  const second = calculation.sheets.c1.lines.find((line) => line.row === hourly.row + 1)!;
  const daily = calculation.sheets.c1.lines.find((line) => Object.values(line.cells).includes(J23))!;
  return { dayMax: J23, hourMax: J18, secondMax: second.cells.J, sewageDay: daily.cells.K, sewageHour: hourly.cells.K };
}

export type Place =
  /** Có trên trang: cuộn tới. */
  | { kind: 'page'; key: string }
  /** Nằm trong Hiệu chỉnh chuyên sâu: mở rồi cuộn tới. */
  | { kind: 'advanced'; key: string }
  /** Nằm trong drawer Sửa của một tuyến/trục/khu vực. */
  | { kind: 'edit'; key: string; id: string }
  /** Chỉ có trong "Xem chi tiết phép tính". */
  | { kind: 'detail'; key: string };

/** Tuyến, trục hoặc khu vực có drawer Sửa chứa trường không có ô riêng. */
function drawerOf(calculation: Calculation, path: string): string | null {
  const { sheets } = calculation;
  const route = /^cold\.routes\.(\d+)\./.exec(path);
  if (route) return sheets.c4.lines.filter((line) => line.kind === 'item')[Number(route[1])]?.id ?? null;
  const group = /^drainage\.groups\.(\d+)\.(name|type|items)/.exec(path);
  if (group) return sheets.c5.lines.filter((line) => line.kind === 'total')[Number(group[1])]?.id ?? null;
  // Khu vực mưa không xếp theo thứ tự nhập: tìm qua một ô mang đường dẫn của khu đó.
  const area = /^(storm\.areas\.\d+\.)(name|sourceId|devices)/.exec(path);
  if (area) {
    const row = sheets.c6.rows.find((item) => item.path?.startsWith(area[1]));
    return (row && lineOf(sheets.c6.lines, row)?.id) || null;
  }
  return path.startsWith('storm.roofTotalDevices') ? 'ROOF_TOTAL' : null;
}

/** Tìm chỗ của một ô hoặc của một trường không có ô riêng (khóa "path:<đường dẫn>"). */
export function locate(calculation: Calculation, sheet: SheetId, key: string): Place {
  if (key.startsWith('path:')) {
    const path = key.slice(5);
    const id = drawerOf(calculation, path);
    if (id) return { kind: 'edit', key, id };
    // Khu căn hộ chọn ở Hiệu chỉnh chuyên sâu của C.1.
    if (/^water\.areas(\.\d+\.isResidential)?$/.test(path)) return { kind: 'advanced', key: 'c1.residential' };
    return { kind: 'page', key };
  }

  const row = calculation.sheets[sheet].rows.find((item) => item.key === key);
  const shown = resultKeys(calculation, sheet).has(key);
  if (row?.path) {
    const input = simpleInputs(calculation, sheet).find((item) => item.path === row.path);
    if (input) {
      // Số thiết bị của C.4, C.5 nhập trong drawer Sửa.
      if (/^cold\.routes\.\d+\.extra\.|\.manualCount$/.test(input.path!)) {
        const line = lineOf(calculation.sheets[sheet].lines, input);
        if (line?.id) return { kind: 'edit', key: input.key, id: line.id };
      }
      return { kind: 'page', key: input.key };
    }
    const hidden = advancedRows(calculation, sheet).find((item) => item.path === row.path);
    const invalid = calculation.issues.some((issue) => issue.path === row.path);
    if (hidden && (invalid || !shown)) return { kind: 'advanced', key: hidden.key };
  }
  return shown ? { kind: 'page', key } : { kind: 'detail', key };
}
