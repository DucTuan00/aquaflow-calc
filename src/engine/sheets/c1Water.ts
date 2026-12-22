// C.1 Nhu cầu sử dụng nước. Bố cục hàng theo workbook: khu vực sinh hoạt bắt đầu ở hàng 7.
import type { CalcRow, ProjectInput, WaterArea } from '../../types/waterSystem';
import { BETA_FORMULA_LIMIT, BETA_MAX, DATABASE_RANGES } from '../lookupTables';
import { columnName, Context, missingRow, SheetBuilder, sumRows } from '../rows';

const FIRST_AREA_ROW = 7;
/** Cột BO của C.0 Database: điểm đầu tiên của bảng β. */
const BETA_FIRST_COLUMN = 67;
/** Phần bảng β mà công thức của workbook nội suy. */
const BETA_RANGE = BETA_MAX.filter((row) => row.thousandPeople <= BETA_FORMULA_LIMIT);

/** Công thức nội suy β đúng như workbook. */
function betaFormula(people: string): string {
  const cell = (index: number, row: number) =>
    `'${DATABASE_RANGES.sheet}'!$${columnName(BETA_FIRST_COLUMN + index)}$${row}`;
  const x = `(${people}/1000)`;
  let formula = '0';
  for (let i = BETA_RANGE.length - 2; i >= 0; i -= 1) {
    const [x0, y0, x1, y1] = [cell(i, 5), cell(i, 6), cell(i + 1, 5), cell(i + 1, 6)];
    formula = `IF(AND(${x}>=${x0},${x}<=${x1}),(${y1}-((${x1}-${x})*(${y1}-${y0}))/(${x1}-${x0})),${formula})`;
  }
  return formula;
}

export function interpolateBeta(people: number): number | null {
  const x = people / 1000;
  const table = BETA_RANGE;
  for (let i = 0; i < table.length - 1; i += 1) {
    const { thousandPeople: x0, betaMax: y0 } = table[i];
    const { thousandPeople: x1, betaMax: y1 } = table[i + 1];
    if (x >= x0 && x <= x1) return y1 - ((x1 - x) * (y1 - y0)) / (x1 - x0);
  }
  return null;
}

interface AreaRows {
  people: CalcRow | null;
  rate: CalcRow;
  water: CalcRow;
  sewage: CalcRow | null;
}

function areaRows(sheet: SheetBuilder, area: WaterArea, index: number, row: number): AreaRows {
  const path = `water.areas.${index}`;
  const cells: Record<string, CalcRow> = {};
  const label = (text: string) => `${text} - ${area.name}`;

  if (area.method === 'area') {
    cells.C = sheet.input({
      cell: `C${row}`,
      label: label('Diện tích sàn'),
      symbol: 'S',
      unit: 'm²',
      value: area.area,
      path: `${path}.area`,
    });
  } else if (area.peopleMode === 'byUnit') {
    cells.D = sheet.input({
      cell: `D${row}`,
      label: label('Số lượng phòng/căn'),
      symbol: 'n_p',
      unit: 'phòng',
      digits: 0,
      value: area.units,
      path: `${path}.units`,
    });
    cells.E = sheet.input({
      cell: `E${row}`,
      label: label('Số người mỗi phòng/căn'),
      symbol: 'm',
      unit: 'người/phòng',
      value: area.personsPerUnit,
      path: `${path}.personsPerUnit`,
    });
    cells.G = sheet.calc({
      cell: `G${row}`,
      label: label('Số người'),
      symbol: 'N',
      unit: 'người',
      deps: { d: cells.D, e: cells.E },
      compute: (v) => v.d * v.e,
      formula: '{d} × {e}',
      excel: (r) => `${r.d}*${r.e}`,
    });
  } else {
    cells.G = sheet.input({
      cell: `G${row}`,
      label: label('Số người'),
      symbol: 'N',
      unit: 'người',
      digits: 0,
      value: area.people,
      path: `${path}.people`,
    });
  }

  cells.H = sheet.input({
    cell: `H${row}`,
    label: label('Mức tiêu thụ'),
    symbol: 'qic',
    unit: area.method === 'person' ? 'l/người.ngày' : 'l/m².ngày',
    value: area.rate,
    path: `${path}.rate`,
  });
  cells.I = sheet.input({
    cell: `I${row}`,
    label: label('Số ca làm việc'),
    symbol: 'w',
    unit: 'ca',
    value: area.shifts,
    path: `${path}.shifts`,
    optional: true,
  });

  const base = area.method === 'person' ? cells.G : cells.C;
  // Ca để trống = 1, giống PRODUCT bỏ qua ô trống.
  const hasShifts = cells.I.value !== null || cells.I.reason !== null;
  const deps: Record<string, CalcRow> = hasShifts ? { b: base, h: cells.H, i: cells.I } : { b: base, h: cells.H };
  const first = area.method === 'person' ? 'G' : 'C';
  cells.J = sheet.calc({
    cell: `J${row}`,
    label: label('Lượng nước'),
    symbol: 'Q',
    unit: 'm³/ngày',
    deps,
    compute: (v) => (v.b * v.h * (hasShifts ? v.i : 1)) / 1000,
    formula: hasShifts ? '{b} × {h} × {i} / 1000' : '{b} × {h} / 1000',
    excel: (r) =>
      area.category === 'domestic'
        ? `PRODUCT(${first}${row}:I${row})/1000`
        : `${r.b}*${r.h}${hasShifts ? `*${r.i}` : ''}/1000`,
  });
  if (area.category === 'domestic') {
    cells.K = sheet.calc({
      cell: `K${row}`,
      label: label('Lượng nước thải'),
      symbol: 'Qt',
      unit: 'm³/ngày',
      deps: { j: cells.J },
      compute: (v) => v.j,
      formula: '{j}',
      excel: (r) => r.j,
    });
  }

  sheet.line(row, 'item', area.name, cells, area.id);
  return { people: cells.G ?? null, rate: cells.H, water: cells.J, sewage: cells.K ?? null };
}

export function calculateWater(input: ProjectInput, context: Context) {
  const sheet = new SheetBuilder('c1', context);
  const { water } = input;
  const indexed = water.areas.map((area, index) => ({ area, index }));
  const domestic = indexed.filter((item) => item.area.category === 'domestic');
  const technical = indexed.filter((item) => item.area.category === 'technical');

  const technicalHeader = FIRST_AREA_ROW + domestic.length;
  const totalHeader = technicalHeader + technical.length + 1;

  const rowsById = new Map<string, AreaRows>();
  domestic.forEach(({ area, index }, position) =>
    rowsById.set(area.id, areaRows(sheet, area, index, FIRST_AREA_ROW + position)),
  );
  technical.forEach(({ area, index }, position) =>
    rowsById.set(area.id, areaRows(sheet, area, index, technicalHeader + 1 + position)),
  );

  /** Tổng một cột trên một khối hàng khu vực. */
  const blockSum = (column: string, row: number, label: string, symbol: string, rows: CalcRow[], first: number, count: number) =>
    sheet.calc({
      cell: `${column}${row}`,
      label,
      symbol,
      unit: column === 'G' ? 'người' : 'm³/ngày',
      compute: () => sumRows(rows),
      formula: column === 'G' ? 'Σ số người' : 'Σ lượng nước các khu vực',
      excel: count > 0 ? () => `SUM(${column}${first}:${column}${first + count - 1})` : undefined,
    });

  const domesticRows = domestic.map(({ area }) => rowsById.get(area.id)!);
  const technicalRows = technical.map(({ area }) => rowsById.get(area.id)!);
  const domesticPeople = domestic
    .filter(({ area }) => area.method === 'person')
    .map(({ area }) => rowsById.get(area.id)!.people!);

  const G6 = blockSum('G', 6, 'Tổng số người sinh hoạt', 'N', domesticPeople, FIRST_AREA_ROW, domestic.length);
  const J6 = blockSum('J', 6, 'Tổng nước sinh hoạt', 'Qsh', domesticRows.map((r) => r.water), FIRST_AREA_ROW, domestic.length);
  const K6 = blockSum('K', 6, 'Tổng nước thải sinh hoạt', 'Qtsh', domesticRows.map((r) => r.sewage!), FIRST_AREA_ROW, domestic.length);
  sheet.line(6, 'section', 'Nước sinh hoạt', { G: G6, J: J6, K: K6 });

  const JT = blockSum('J', technicalHeader, 'Tổng nước kỹ thuật', 'Qkt', technicalRows.map((r) => r.water), technicalHeader + 1, technical.length);
  sheet.line(technicalHeader, 'section', 'Cấp nước kỹ thuật', { J: JT });
  sheet.line(totalHeader, 'section', 'Tổng cộng');

  const [r15, r16, r17, r18, r19, r20, r21, r22, r23] = Array.from({ length: 9 }, (_, i) => totalHeader + 1 + i);
  const flow = { unit: 'm³/ngày', symbol: 'Qtb' };

  const J15 = sheet.calc({
    cell: `J${r15}`,
    label: 'Lưu lượng nước trung bình ngày',
    ...flow,
    deps: { t: JT, s: J6 },
    compute: (v) => v.t + v.s,
    formula: '{t} + {s}',
    excel: (r) => `${r.t}+${r.s}`,
  });
  const K15 = sheet.calc({
    cell: `K${r15}`,
    label: 'Nước thải trung bình ngày',
    ...flow,
    deps: { s: K6 },
    compute: (v) => v.s,
    formula: '{s}',
    excel: (r) => r.s,
  });
  const D16 = sheet.input({
    cell: `D${r16}`,
    label: 'Tỷ lệ lưu lượng dự phòng',
    value: water.reserveRatio,
    path: 'water.reserveRatio',
    role: 'default',
  });
  const reserve = (column: 'J' | 'K', average: CalcRow, label: string) =>
    sheet.calc({
      cell: `${column}${r16}`,
      label,
      symbol: 'Qdp',
      unit: 'm³/ngày',
      deps: { d: D16, q: average },
      compute: (v) => v.d * v.q,
      formula: '{d} × {q}',
      excel: (r) => `${r.d}*${r.q}`,
    });
  const J16 = reserve('J', J15, 'Lưu lượng dự phòng');
  const K16 = reserve('K', K15, 'Nước thải dự phòng');
  const total = (column: 'J' | 'K', average: CalcRow, extra: CalcRow, label: string) =>
    sheet.calc({
      cell: `${column}${r17}`,
      label,
      symbol: 'Qngày',
      unit: 'm³/ngày',
      deps: { a: average, e: extra },
      compute: (v) => v.a + v.e,
      formula: '{a} + {e}',
      excel: (r) => `${r.a}+${r.e}`,
    });
  const J17 = total('J', J15, J16, 'Tổng lưu lượng ngày');
  const K17 = total('K', K15, K16, 'Tổng nước thải ngày');

  const J21 = sheet.input({
    cell: `J${r21}`,
    label: 'Hệ số tiện nghi của công trình',
    symbol: 'αmax',
    value: water.alphaMax,
    path: 'water.alphaMax',
    role: 'default',
  });
  const J22 = sheet.calc({
    cell: `J${r22}`,
    label: 'Hệ số số dân cư trong khu vực',
    symbol: 'βmax',
    digits: 4,
    deps: { n: G6 },
    compute: (v) =>
      interpolateBeta(v.n) ?? {
        reason: `Số người (${v.n.toLocaleString('vi-VN')}) ngoài khoảng 100–20.000 người mà bảng tính nội suy βmax. Hãy nhập tay βmax`,
      },
    formula: 'Nội suy Bảng 3.2 theo {n} người',
    excel: (r) => betaFormula(r.n),
    override: { value: water.betaMaxOverride, path: 'water.betaMaxOverride' },
  });
  const J20 = sheet.calc({
    cell: `J${r20}`,
    label: 'Hệ số dùng nước giờ lớn nhất',
    symbol: 'Khmax',
    digits: 4,
    deps: { a: J21, b: J22 },
    compute: (v) => v.a * v.b,
    formula: '{a} × {b}',
    excel: (r) => `${r.a}*${r.b}`,
  });
  const D23 = sheet.input({
    cell: `D${r23}`,
    label: 'Hệ số không điều hòa ngày',
    symbol: 'K',
    value: water.kDay,
    path: 'water.kDay',
    role: 'default',
  });
  const dayMax = (column: 'J' | 'K', base: CalcRow, label: string) =>
    sheet.calc({
      cell: `${column}${r23}`,
      label,
      symbol: 'Qngày max',
      unit: 'm³/ngày',
      deps: { q: base, k: D23 },
      compute: (v) => v.q * v.k,
      formula: '{q} × {k}',
      excel: (r) => `${r.q}*${r.k}`,
    });
  const J23 = dayMax('J', J17, 'Lưu lượng nước ngày lớn nhất');
  const K23 = dayMax('K', K17, 'Nước thải ngày lớn nhất');

  const J18 = sheet.calc({
    cell: `J${r18}`,
    label: 'Lưu lượng giờ dùng nước lớn nhất',
    symbol: 'Qhmax',
    unit: 'm³/h',
    deps: { q: J23, k: J20 },
    compute: (v) => (v.q * v.k) / 24,
    formula: '{q} × {k} / 24',
    excel: (r) => `${r.q}*${r.k}/24`,
  });
  const K18 = sheet.calc({
    cell: `K${r18}`,
    label: 'Nước thải giờ lớn nhất',
    symbol: 'Qhmax',
    unit: 'm³/h',
    deps: { q: K23, k: J20 },
    compute: (v) => (v.q / 24) * v.k,
    formula: '{q} / 24 × {k}',
    excel: (r) => `+${r.q}/24*${r.k}`,
  });
  const perSecond = (column: 'J' | 'K', hourly: CalcRow, label: string) =>
    sheet.calc({
      cell: `${column}${r19}`,
      label,
      symbol: 'qs',
      unit: 'l/s',
      deps: { q: hourly },
      compute: (v) => v.q / 3.6,
      formula: '{q} / 3,6',
      excel: (r) => `${r.q}/3.6`,
    });
  const J19 = perSecond('J', J18, 'Lưu lượng giây dùng nước lớn nhất');
  const K19 = perSecond('K', K18, 'Nước thải giây lớn nhất');

  sheet.line(r15, 'total', 'Lưu lượng nước trung bình ngày', { J: J15, K: K15 });
  sheet.line(r16, 'total', 'Lưu lượng dự phòng', { D: D16, J: J16, K: K16 });
  sheet.line(r17, 'total', 'Tổng cộng', { J: J17, K: K17 });
  sheet.line(r18, 'total', 'Lưu lượng giờ dùng nước lớn nhất', { J: J18, K: K18 });
  sheet.line(r19, 'total', 'Lưu lượng giây dùng nước lớn nhất', { J: J19, K: K19 });
  sheet.line(r20, 'total', 'Hệ số dùng nước giờ lớn nhất', { J: J20 });
  sheet.line(r21, 'total', 'Hệ số kể đến mức độ tiện nghi của công trình', { J: J21 });
  sheet.line(r22, 'total', 'Hệ số kể đến số dân cư trong khu vực', { J: J22 });
  sheet.line(r23, 'total', 'Lưu lượng nước lớn nhất ngày', { D: D23, J: J23, K: K23 });

  const home = water.areas.find((area) => area.isResidential);
  const homeRows = home ? rowsById.get(home.id) : undefined;
  const noHome = (label: string) =>
    missingRow('c1', label, 'Chưa xác định khu căn hộ tính theo người (C.1)');

  return {
    sheet: sheet.result(),
    J15,
    J17,
    J18,
    J20,
    J21,
    J22,
    J23,
    K23,
    residentialRate: homeRows?.rate ?? noHome('Định mức khu căn hộ'),
    residentialPeople: homeRows?.people ?? noHome('Số người khu căn hộ'),
  };
}

export type WaterRows = ReturnType<typeof calculateWater>;
