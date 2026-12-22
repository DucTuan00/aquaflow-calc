// C.6 Thoát nước mưa. Khu mái đứng trước kèm hàng "Tổng", sau đó là lô gia và hốc giàn nóng.
import type { CalcRow, ProjectInput, StormArea, StormDevice } from '../../types/waterSystem';
import { roundUp } from '../excelMath';
import { stormCapacity, stormCapacityKey, stormCapacityRow } from '../lookupTables';
import { columnName, Context, missingRow, SheetBuilder, sumRows } from '../rows';

/** Cột thiết bị của workbook theo loại-DN-độ dốc; ống đứng DN110 dùng cột O cho mái, M cho khu khác. */
const ROOF_COLUMNS: Record<string, string> = {
  'funnel-50-1': 'I',
  'funnel-65-1': 'J',
  'stack-60-1': 'K',
  'stack-75-1': 'L',
  'funnel-100-1': 'N',
  'stack-110-1': 'O',
  'funnel-150-1': 'P',
  'horizontal-150-1': 'Q',
  'horizontal-200-1': 'R',
  'horizontal-250-1': 'S',
};
const OTHER_COLUMNS: Record<string, string> = { ...ROOF_COLUMNS, 'stack-110-1': 'M' };
/** Thiết bị ngoài bố cục gốc nối tiếp ngay sau cột S. */
const FIRST_EXTRA_COLUMN = 20; // T
/** Cột đầu của bảng năng lực trong bố cục gốc. */
const CAPACITY_TABLE_COLUMN = 24; // X

/** Hàng của bảng năng lực cục bộ trên sheet. */
const CAPACITY_ROWS = { funnel: 9, stack: 10, horizontal1: 11, horizontal2: 12 } as const;

export const DEVICE_LABELS: Record<StormDevice['type'], string> = {
  funnel: 'Phễu thu',
  stack: 'Ống đứng',
  horizontal: 'Ống ngang',
};

export const STORM_SECTIONS = { roof: 'Mái', loggia: 'Lô gia', condenser: 'Hốc kỹ thuật giàn nóng' } as const;
type Section = keyof typeof STORM_SECTIONS;

export function deviceName(device: StormDevice): string {
  const slope = device.type === 'horizontal' ? ` dốc ${device.slope}%` : '';
  return `${DEVICE_LABELS[device.type]} DN${device.dn}${slope}`;
}

const deviceKey = (device: StormDevice) =>
  `${device.type}-${device.dn}-${device.type === 'horizontal' ? device.slope : 1}`;

export interface StormLayout {
  /** Cột của các thiết bị ngoài bố cục gốc. */
  extra: { column: string; device: StormDevice }[];
  /** Cột ghi chú, ngay sau cột thiết bị cuối. */
  noteColumn: number;
  /** Cột đầu của bảng năng lực; dịch sang phải khi nhiều thiết bị ngoài bố cục. */
  tableColumn: number;
}

/** Tên cột của bảng năng lực sau khi dịch bảng. */
export function capacityColumn(dn: number, layout: StormLayout): string {
  const original = stormCapacityRow(dn)!.column;
  const index = [...original].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  return columnName(index - CAPACITY_TABLE_COLUMN + layout.tableColumn);
}

export function stormLayout(input: ProjectInput): StormLayout {
  const { areas, roofTotalDevices } = input.storm;
  const extra = new Map<string, StormDevice>();
  const collect = (devices: StormDevice[], columns: Record<string, string>) => {
    for (const device of devices) {
      if (!columns[deviceKey(device)] && !extra.has(deviceKey(device))) extra.set(deviceKey(device), device);
    }
  };
  areas.forEach((area) => collect(area.devices, area.kind === 'roof' ? ROOF_COLUMNS : OTHER_COLUMNS));
  collect(roofTotalDevices, ROOF_COLUMNS);
  return {
    extra: [...extra.values()].map((device, i) => ({ column: columnName(FIRST_EXTRA_COLUMN + i), device })),
    noteColumn: FIRST_EXTRA_COLUMN + extra.size,
    tableColumn: Math.max(CAPACITY_TABLE_COLUMN, FIRST_EXTRA_COLUMN + extra.size + 2),
  };
}

export interface StormDeviceRows {
  device: StormDevice;
  count: CalcRow;
}

export interface StormAreaRows {
  id: string;
  flow: CalcRow;
  devices: StormDeviceRows[];
}

export function calculateStorm(input: ProjectInput, context: Context) {
  const sheet = new SheetBuilder('c6', context);
  const { q5, areas, roofTotalDevices } = input.storm;
  const results: StormAreaRows[] = [];
  const layout = stormLayout(input);
  const extraColumns = new Map(layout.extra.map((item) => [deviceKey(item.device), item.column]));
  const deviceColumn = (device: StormDevice, columns: Record<string, string>) =>
    columns[deviceKey(device)] ?? extraColumns.get(deviceKey(device))!;

  const devicesFor = (devices: StormDevice[], flow: CalcRow, row: number, title: string, columns: Record<string, string>) => {
    const used = new Set<string>();
    return devices.flatMap((device) => {
      const column = deviceColumn(device, columns);
      // Thiết bị lặp đã được báo lỗi ở phần kiểm tra dữ liệu.
      if (used.has(column)) return [];
      used.add(column);
      const capacity = stormCapacity(device.type, device.dn, device.slope);
      const count = sheet.calc({
        cell: `${column}${row}`,
        label: `${deviceName(device)} - ${title}`,
        unit: 'cái',
        digits: 0,
        deps: { q: flow },
        compute: (v) =>
          capacity === null
            ? { reason: `${deviceName(device)}: không có dữ liệu năng lực, chọn DN khác` }
            : roundUp(v.q / capacity, 0),
        formula: `Làm tròn lên của {q} / ${capacity?.toLocaleString('vi-VN') ?? '?'}`,
        excel: (r) => {
          const local = capacityColumn(device.dn, layout);
          const capacityRow = CAPACITY_ROWS[stormCapacityKey(device.type, device.slope)];
          return `ROUNDUP(${r.q}/$${local}$${capacityRow},0)`;
        },
      });
      return [{ device, count }];
    });
  };
  const deviceCells = (devices: StormDeviceRows[]) =>
    Object.fromEntries(devices.map((d) => [d.count.cell.replace(/\d+$/, ''), d.count]));

  const intensity = (row: number) =>
    sheet.input({ cell: `F${row}`, label: 'Cường độ mưa', symbol: 'q5', unit: 'l/s.ha', value: q5, path: 'storm.q5', role: 'default' });

  /** Các hàng diện tích của một khu vực (không phải trục gom). */
  const surface = (area: StormArea, index: number, row: number) => {
    const path = `storm.areas.${index}`;
    const label = (text: string) => `${text} - ${area.name}`;
    const C = sheet.input({ cell: `C${row}`, label: label('Diện tích mặt bằng'), symbol: 'Af', unit: 'm²', value: area.planArea, path: `${path}.planArea` });
    const D = sheet.input({ cell: `D${row}`, label: label('Diện tích tường'), symbol: 'Aw', unit: 'm²', value: area.wallArea, path: `${path}.wallArea` });
    const E = sheet.calc({
      cell: `E${row}`,
      label: label('Tổng diện tích tính toán'),
      symbol: 'A∑',
      unit: 'm²',
      deps: { f: C, w: D },
      compute: (v) => v.f + v.w / 3,
      formula: '{f} + {w} / 3',
      excel: (r) => `${r.f}+${r.w}/3`,
    });
    const F = intensity(row);
    const G = sheet.input({ cell: `G${row}`, label: label('Hệ số điều chỉnh'), symbol: 'k', value: area.factorK, path: `${path}.factorK`, role: 'default' });
    const H = sheet.calc({
      cell: `H${row}`,
      label: label('Lưu lượng nước mưa'),
      symbol: 'Q',
      unit: 'l/s',
      digits: 4,
      deps: { a: E, q: F, k: G },
      compute: (v) => (v.a * v.q * v.k) / 10000,
      formula: '{a} × {q} × {k} / 10000',
      excel: (r) => `${r.a}*${r.q}*${r.k}/10000`,
    });
    return { C, D, E, F, G, H };
  };

  const indexed = areas.map((area, index) => ({ area, index }));
  const roofs = indexed.filter((x) => x.area.kind === 'roof');
  const others = indexed.filter((x) => x.area.kind !== 'roof');
  let row = 6;
  sheet.line(row, 'section', STORM_SECTIONS.roof);
  row += 1;

  const roofCells = roofs.map(({ area, index }) => {
    const cells = surface(area, index, row);
    const devices = devicesFor(area.devices, cells.H, row, area.name, ROOF_COLUMNS);
    sheet.line(row, 'item', area.name, { ...cells, ...deviceCells(devices) }, area.id);
    results.push({ id: area.id, flow: cells.H, devices });
    row += 1;
    return cells;
  });

  let roofTotal: StormAreaRows | null = null;
  if (roofCells.length > 0) {
    const total = (column: 'C' | 'D', label: string, symbol: string) =>
      sheet.calc({
        cell: `${column}${row}`,
        label,
        symbol,
        unit: 'm²',
        compute: () => sumRows(roofCells.map((c) => c[column])),
        formula: 'Σ diện tích các mái',
        excel: () => roofCells.map((c) => c[column].cell).join('+'),
      });
    const C = total('C', 'Tổng diện tích mặt bằng mái', 'Af');
    const D = total('D', 'Tổng diện tích tường của mái', 'Aw');
    const E = sheet.calc({
      cell: `E${row}`,
      label: 'Tổng diện tích tính toán mái',
      symbol: 'A∑',
      unit: 'm²',
      deps: { f: C, w: D },
      compute: (v) => v.f + v.w / 3,
      formula: '{f} + {w} / 3',
      excel: (r) => `${r.f}+${r.w}/3`,
    });
    const F = intensity(row);
    const factors = new Set(roofs.map((x) => x.area.factorK));
    const sameFactor = factors.size === 1;
    const G = sameFactor
      ? sheet.constant({ cell: `G${row}`, label: 'Hệ số điều chỉnh tổng mái', symbol: 'k', value: roofCells[0].G.value })
      : sheet.blank({ cell: `G${row}`, label: 'Hệ số điều chỉnh tổng mái', symbol: 'k' });
    const H = sheet.calc({
      cell: `H${row}`,
      label: 'Lưu lượng nước mưa tổng mái',
      symbol: 'Q',
      unit: 'l/s',
      digits: 4,
      deps: { a: E, q: F },
      compute: (v) => {
        if (!sameFactor) return sumRows(roofCells.map((c) => c.H));
        const k = roofCells[0].G.value;
        return k === null ? { reason: roofCells[0].G.reason! } : (v.a * v.q * (k as number)) / 10000;
      },
      formula: sameFactor ? '{a} × {q} × k / 10000' : 'Σ lưu lượng các mái (hệ số k khác nhau)',
      excel: (r) => (sameFactor ? `${r.a}*${r.q}*${G.cell}/10000` : roofCells.map((c) => c.H.cell).join('+')),
    });
    const devices = devicesFor(roofTotalDevices, H, row, 'Tổng mái', ROOF_COLUMNS);
    sheet.line(row, 'total', 'Tổng', { C, D, E, F, G, H, ...deviceCells(devices) }, 'ROOF_TOTAL');
    roofTotal = { id: 'ROOF_TOTAL', flow: H, devices };
    row += 1;
  }

  const sectionOf = (area: StormArea): Section => {
    const owner = area.kind === 'trunk' ? areas.find((a) => a.id === area.sourceId) : area;
    return owner?.kind === 'condenser' ? 'condenser' : 'loggia';
  };
  let previous: Section | null = null;
  others.forEach(({ area, index }) => {
    const section = sectionOf(area);
    if (section !== previous) {
      sheet.line(row, 'section', STORM_SECTIONS[section]);
      previous = section;
      row += 1;
    }
    let flow: CalcRow;
    let cells: Record<string, CalcRow>;
    if (area.kind === 'trunk') {
      const source = results.find((r) => r.id === area.sourceId);
      const sourceFlow =
        source?.flow ?? missingRow('c6', 'Lưu lượng khu vực nguồn', `${area.name}: chưa chọn khu vực nguồn đứng trước`);
      const multiplier = sheet.input({
        cell: `ZZ${row}`,
        auxiliary: true,
        label: `Số tầng gom - ${area.name}`,
        unit: 'tầng',
        digits: 0,
        value: area.multiplier,
        path: `storm.areas.${index}.multiplier`,
      });
      flow = sheet.calc({
        cell: `H${row}`,
        label: `Lưu lượng nước mưa - ${area.name}`,
        symbol: 'Qtrục',
        unit: 'l/s',
        digits: 4,
        deps: { q: sourceFlow, n: multiplier },
        compute: (v) => v.q * v.n,
        formula: '{q} × {n}',
        excel: (r) => `${r.q}*${area.multiplier}`,
      });
      cells = { ZZ: multiplier, H: flow };
    } else {
      const surfaceCells = surface(area, index, row);
      flow = surfaceCells.H;
      cells = surfaceCells;
    }
    const devices = devicesFor(area.devices, flow, row, area.name, OTHER_COLUMNS);
    sheet.line(row, 'item', area.name, { ...cells, ...deviceCells(devices) }, area.id);
    results.push({ id: area.id, flow, devices });
    row += 1;
  });

  return { sheet: sheet.result(), areas: results, roofTotal, layout };
}
