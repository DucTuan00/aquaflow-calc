// C.5 Thủy lực đường ống thoát nước. Mỗi trục gồm hàng tiêu đề, các hàng thiết bị và hàng tổng.
import { DRAIN_FIXTURE_LABELS } from '../../constants/defaults';
import type { CalcRow, DrainGroup, DrainGroupType, ProjectInput } from '../../types/waterSystem';
import { normalize } from '../excelMath';
import { DATABASE_RANGES, DRAIN_SIZE_TO_UPVC, DRAIN_TABLE, DRAIN_UNITS, MIN_DRAIN_SIZE } from '../lookupTables';
import { Context, missingRow, SheetBuilder, sumRows } from '../rows';
import type { ColdRows } from './c4Cold';

const FIRST_ROW = 5;

export const DRAIN_GROUP_TYPES: Record<DrainGroupType, string> = {
  stack: 'Ống đứng',
  horizontal: 'Ống ngang',
  vent: 'Ống thông hơi',
};

/** Hàng sức tải của bảng 7-5 trên sheet C.0 Database (cột CF:CP). */
const TABLE_ROW: Record<DrainGroupType, number> = { stack: 7, horizontal: 8, vent: 9 };

/** Hàng "Đường kính ngoài uPVC quy đổi" ngay dưới bảng 7-5. */
export const UPVC_ROW = 10;

/** Tra sức tải theo chính đường kính đang ghi ở ô `size`, để sửa cỡ trong Excel thì sức tải đổi theo. */
export function drainCapacityFormula(size: string, type: DrainGroupType): string {
  const range = (row: number) => `'${DATABASE_RANGES.sheet}'!$CF$${row}:$CP$${row}`;
  const found = `INDEX(${range(TABLE_ROW[type])},MATCH(${size},${range(UPVC_ROW)},0))`;
  return `IFERROR(IF(${found}="","Cần kiểm tra dữ liệu",${found}),"Cần kiểm tra dữ liệu")`;
}

/** Cỡ bảng 7-5 nhỏ nhất có sức tải lớn hơn hoặc bằng tổng đương lượng. */
export function chooseDrainSize(load: number, type: DrainGroupType) {
  const total = normalize(load);
  return DRAIN_TABLE.find((row) => row[type] !== null && row[type]! >= total) ?? null;
}

/**
 * Đường kính tối thiểu theo loại ống và thiết bị có trong trục (xét theo dòng thiết bị, không theo
 * số lượng); null = không giới hạn.
 */
export function minDrainSize(group: DrainGroup): number | null {
  const has = (...fixtures: DrainGroup['items'][number]['fixture'][]) => group.items.some((item) => fixtures.includes(item.fixture));
  if (group.type === 'stack') return has('toilet', 'urinal') ? MIN_DRAIN_SIZE.blackWaterStack : MIN_DRAIN_SIZE.greyWaterStack;
  return group.type === 'horizontal' && has('toilet') ? MIN_DRAIN_SIZE.toiletHorizontal : null;
}

const tableSizeFor = (outside: number) =>
  DRAIN_TABLE.find((row) => DRAIN_SIZE_TO_UPVC[row.size] === outside) ?? null;

export interface DrainGroupRows {
  id: string;
  load: CalcRow;
  size: CalcRow;
  capacity: CalcRow;
}

export function calculateDrainage(input: ProjectInput, context: Context, cold: ColdRows) {
  const sheet = new SheetBuilder('c5', context);
  const results: DrainGroupRows[] = [];
  let row = FIRST_ROW;

  const countRow = (group: DrainGroup, groupIndex: number, itemIndex: number, line: number): CalcRow => {
    const item = group.items[itemIndex];
    const cell = `D${line}`;
    const label = `Số ${DRAIN_FIXTURE_LABELS[item.fixture].toLowerCase()} - ${group.name}`;
    const path = `drainage.groups.${groupIndex}.items.${itemIndex}`;
    const base = { cell, label, unit: 'cái', digits: 0 };
    if (item.countSource === null) {
      return sheet.input({ ...base, value: item.manualCount, path: `${path}.manualCount` });
    }
    const route = item.countSource === 'TOTAL' ? cold.total : cold.routes.find((r) => r.id === item.countSource);
    return sheet.link(
      base,
      route?.counts[item.fixture] ?? missingRow('c4', label, `${group.name}: tuyến nguồn số lượng không còn tồn tại`),
    );
  };

  input.drainage.groups.forEach((group, index) => {
    const path = `drainage.groups.${index}`;
    sheet.line(row, 'section', group.name, {}, group.id);
    row += 1;

    const totals: CalcRow[] = [];
    const counted: number[] = [];
    const minimum = minDrainSize(group);
    group.items.forEach((item, itemIndex) => {
      const line = row;
      row += 1;
      const name = DRAIN_FIXTURE_LABELS[item.fixture];
      const C = sheet.constant({ cell: `C${line}`, label: `Thiết bị - ${group.name}`, value: name });
      const D = countRow(group, index, itemIndex, line);
      const E = sheet.constant({
        cell: `E${line}`,
        label: `Đương lượng ${name.toLowerCase()} - ${group.name}`,
        symbol: 'N',
        value: DRAIN_UNITS[item.fixture],
      });
      const F = sheet.calc({
        cell: `F${line}`,
        label: `Tổng đương lượng ${name.toLowerCase()} - ${group.name}`,
        symbol: '∑N',
        digits: 1,
        deps: { d: D, e: E },
        compute: (v) => v.d * v.e,
        formula: '{d} × {e}',
        excel: (r) => `${r.d}*${r.e}`,
      });
      sheet.line(line, 'item', name, { C, D, E, F }, group.id);
      totals.push(F);
      counted.push(line);
    });

    const totalRow = row;
    row += 1;
    const label = (text: string) => `${text} - ${group.name}`;
    const factor = sheet.input({
      cell: `E${totalRow}`,
      auxiliary: true,
      label: label('Hệ số nhân tổng đương lượng'),
      value: group.totalFactor,
      path: `${path}.totalFactor`,
      role: 'default',
    });
    const F = sheet.calc({
      cell: `F${totalRow}`,
      label: label('Tổng đương lượng'),
      symbol: '∑N',
      digits: 2,
      deps: { k: factor },
      compute: (v) => {
        const sum = sumRows(totals);
        return typeof sum === 'number' ? sum * v.k : sum;
      },
      formula: group.totalFactor === 1 ? 'Σ đương lượng thiết bị' : 'Σ đương lượng thiết bị × {k}',
      excel: () => {
        // Hàng thiết bị của một trục luôn liền nhau.
        const range =
          counted.length === 0
            ? '0'
            : `SUM(F${counted[0]}${counted.length > 1 ? `:F${counted[counted.length - 1]}` : ''})`;
        if (group.totalFactor === 1) return range;
        return group.totalFactor === 0.5 ? `${range}/2` : `${range}*${group.totalFactor}`;
      },
    });
    const G = sheet.input({ cell: `G${totalRow}`, label: label('Chiều dài ống'), symbol: 'L', unit: 'm', value: group.length, path: `${path}.length` });
    const H = sheet.input({ cell: `H${totalRow}`, label: label('Vật liệu ống'), value: group.material, path: `${path}.material`, role: 'default' });
    const J = sheet.input({ cell: `J${totalRow}`, label: label('Áp lực làm việc của ống'), symbol: 'PN', unit: 'bar', digits: 0, value: group.pn, path: `${path}.pn`, role: 'default' });

    const blank = F.value === 0;
    const I = blank
      ? sheet.blank({ cell: `I${totalRow}`, label: label('Đường kính ngoài'), symbol: 'D', unit: 'mm', digits: 0 })
      : sheet.calc({
          cell: `I${totalRow}`,
          label: label('Đường kính ngoài'),
          symbol: 'D',
          unit: 'mm',
          digits: 0,
          deps: { n: F },
          compute: (v) => {
            const chosen = chooseDrainSize(v.n, group.type);
            return chosen
              ? Math.max(DRAIN_SIZE_TO_UPVC[chosen.size], minimum ?? 0)
              : { reason: `${group.name}: tổng đương lượng ${v.n} vượt sức tải lớn nhất của bảng 7-5. Kiểm tra phân đoạn hoặc bổ sung đường kính` };
          },
          formula: `Cỡ nhỏ nhất có sức tải ≥ {n} (bảng 7-5, quy đổi sang uPVC)${minimum === null ? '' : `, không nhỏ hơn D${minimum}`}`,
          override: { value: group.sizeOverride, path: `${path}.sizeOverride` },
          check: (value, v) => {
            if (minimum !== null && Number(value) < minimum) return 'fail';
            const capacity = tableSizeFor(Number(value))?.[group.type];
            // Bảng 7-5 không có sức tải cho cỡ đã chọn thì không kết luận được.
            if (capacity === null || capacity === undefined) return 'check';
            return capacity >= normalize(v.n) ? 'pass' : 'fail';
          },
        });
    if (I.status === 'fail' && minimum !== null && Number(I.value) < minimum) {
      const kind = group.type === 'stack' ? 'ống đứng' : 'ống ngang thoát xí';
      I.reason = `${group.name}: D${I.value} nhỏ hơn đường kính tối thiểu D${minimum} của ${kind}`;
    }
    const K = blank
      ? sheet.blank({ cell: `K${totalRow}`, label: label('Tên ống') })
      : sheet.calc({
          cell: `K${totalRow}`,
          label: label('Tên ống'),
          deps: { h: H, i: I, j: J },
          compute: (v) => `Ống ${v.h} D${v.i} PN${v.j}`,
          excel: (r) => `"Ống "&${r.h}&" D"&${r.i}&" PN"&${r.j}`,
        });
    const tableSize = typeof I.value === 'number' ? tableSizeFor(I.value) : null;
    const L = blank
      ? sheet.blank({ cell: `L${totalRow}`, auxiliary: true, label: label('Sức tải cho phép'), unit: 'đương lượng', digits: 0 })
      : sheet.calc({
          cell: `L${totalRow}`,
          auxiliary: true,
          label: label('Sức tải cho phép (bảng 7-5)'),
          unit: 'đương lượng',
          digits: 0,
          deps: { d: I },
          compute: () =>
            tableSize?.[group.type] ?? { reason: `${group.name}: bảng 7-5 không có sức tải cho đường kính đã chọn` },
          formula: 'Tra bảng 7-5 theo đường kính {d}',
          excel: (r) => drainCapacityFormula(r.d, group.type),
        });

    sheet.line(totalRow, 'total', 'Tổng cộng', { E: factor, F, G, H, I, J, K, L }, group.id);
    results.push({ id: group.id, load: F, size: I, capacity: L });
  });

  return { sheet: sheet.result(), groups: results };
}
