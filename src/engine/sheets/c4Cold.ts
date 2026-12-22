// C.4 Thủy lực đường ống cấp nước lạnh. Hàng động: mỗi khi loại tuyến đổi thì thêm một hàng tiêu đề.
import { FIXTURE_LABELS, FIXTURES } from '../../constants/defaults';
import type { CalcRow, ColdRoute, Fixture, PipeChoice, ProjectInput, RouteType } from '../../types/waterSystem';
import { A_BY_RATE, DATABASE_RANGES, K_ABOVE_LAST, K_BY_LOAD, PPR_PIPES, pprPipes, SUPPLY_EQUIVALENTS } from '../lookupTables';
import { Context, SheetBuilder, sumRows } from '../rows';
import type { WaterRows } from './c1Water';

export const C4_COLUMNS: Record<Fixture, string> = {
  lavabo: 'D',
  shower: 'E',
  bath: 'F',
  sink: 'G',
  urinal: 'H',
  toilet: 'I',
  tap: 'J',
  washer: 'K',
};
const EQUIVALENT_ROW = 5;
const FIRST_ROW = 6;

export const ROUTE_SECTIONS: Record<RouteType, string> = {
  branch: 'Trục cấp nước',
  riser: 'Trục đứng cấp nước',
  boosted: 'Phân vùng tăng áp',
  gravity: 'Phân vùng tự chảy',
};

export interface PipeCandidate {
  outside: number;
  velocity: number;
}

const velocity = (q: number, inside: number) => (q * 4) / (3.14159 * (inside * 0.001) ** 2 * 1000);

/**
 * Chọn ống: vận tốc 1,5–2,0 m/s, không có thì 1,0–2,0 m/s; gần 1,75 m/s nhất, bằng nhau thì
 * đường kính nhỏ hơn.
 */
export function choosePipe(q: number, pn: number): PipeCandidate | null {
  const candidates = pprPipes(pn).map((pipe) => ({ outside: pipe.outside, velocity: velocity(q, pipe.inside) }));
  const within = (min: number) => candidates.filter((c) => c.velocity >= min && c.velocity <= 2);
  const preferred = within(1.5);
  const group = preferred.length > 0 ? preferred : within(1);
  // Danh mục đã sắp theo đường kính tăng dần nên khi bằng nhau giữ cỡ nhỏ hơn.
  return group.reduce<PipeCandidate | null>(
    (best, c) => (best === null || Math.abs(c.velocity - 1.75) < Math.abs(best.velocity - 1.75) ? c : best),
    null,
  );
}

function kValue(load: number): number {
  return K_BY_LOAD.find((row) => load <= row.maxLoad)?.k ?? K_ABOVE_LAST;
}

function kFormula(load: string): string {
  return K_BY_LOAD.reduceRight(
    (rest, row, i) => {
      const condition = i === 0 ? `${load}<=${row.maxLoad}` : `AND(${load}>${K_BY_LOAD[i - 1].maxLoad},${load}<=${row.maxLoad})`;
      return `IF(${condition},${row.k},${rest})`;
    },
    `IF(${load}>${K_BY_LOAD[K_BY_LOAD.length - 1].maxLoad},${K_ABOVE_LAST},"error")`,
  );
}

function aFormula(rate: string): string {
  return A_BY_RATE.reduceRight((rest, row) => `IF(${rate}=${row.rate},${row.a},${rest})`, '"LỖI"');
}

export interface RouteRows {
  id: string;
  counts: Record<Fixture, CalcRow>;
  load: CalcRow;
  q: CalcRow;
  size: CalcRow;
  velocity: CalcRow;
}

export function calculateCold(input: ProjectInput, context: Context, water: WaterRows) {
  const sheet = new SheetBuilder('c4', context);
  const { cold } = input;
  const results: RouteRows[] = [];
  const names = new Map(cold.routes.map((route) => [route.id, route.name]));

  /** Các ô tính thủy lực chung của tuyến và của dòng tổng. */
  const hydraulics = (row: number, counts: Record<Fixture, CalcRow>, choice: PipeChoice, path: string, title: string) => {
    const label = (text: string) => `${text} - ${title}`;
    const L = sheet.calc({
      cell: `L${row}`,
      label: label('Tổng đương lượng'),
      symbol: 'N',
      digits: 1,
      deps: counts,
      compute: (v) => FIXTURES.reduce((sum, fixture) => sum + v[fixture] * SUPPLY_EQUIVALENTS[fixture], 0),
      formula: FIXTURES.map((f) => `{${f}}×${SUPPLY_EQUIVALENTS[f].toLocaleString('vi-VN')}`).join(' + '),
      excel: (r) => FIXTURES.map((f) => `${r[f]}*$${C4_COLUMNS[f]}$${EQUIVALENT_ROW}`).join('+'),
    });
    const N = sheet.calc({
      cell: `N${row}`,
      label: label('Trị số a'),
      symbol: 'a',
      deps: { rate: water.residentialRate },
      compute: (v) =>
        A_BY_RATE.find((item) => item.rate === v.rate)?.a ?? {
          reason: `Định mức ${v.rate} l/người.ngày không có trong bảng trị số a (100–400). Đổi định mức khu căn hộ hoặc nhập tay a`,
        },
      formula: 'Tra trị số a theo định mức {rate}',
      excel: () => aFormula(`'C.1 Water'!$H$${water.residentialRate.cell.slice(1)}`),
      override: { value: cold.aOverride, path: 'cold.aOverride' },
    });
    const blank = L.value === 0;
    const O = blank
      ? sheet.blank({ cell: `O${row}`, label: label('Hệ số K'), symbol: 'K', digits: 3 })
      : sheet.calc({
          cell: `O${row}`,
          label: label('Hệ số K'),
          symbol: 'K',
          digits: 3,
          deps: { n: L },
          compute: (v) => kValue(v.n),
          formula: 'Tra K theo tổng đương lượng {n}',
          excel: (r) => kFormula(r.n),
        });
    const P = blank
      ? sheet.blank({ cell: `P${row}`, label: label('Lưu lượng'), symbol: 'q', unit: 'l/s' })
      : sheet.calc({
          cell: `P${row}`,
          label: label('Lưu lượng tính toán'),
          symbol: 'q',
          unit: 'l/s',
          deps: { n: L, k: O, a: N },
          compute: (v) => 0.2 * (v.n + v.k * v.n) ** (1 / v.a),
          formula: '0,2 × ({n} + {k} × {n}) ^ (1 / {a})',
          excel: (r) => `0.2*(${r.n}+${r.k}*${r.n})^(1/${r.a})`,
        });
    const S = sheet.input({ cell: `S${row}`, label: label('Vật liệu ống'), value: choice.material, path: `${path}.material`, role: 'default' });
    const U = sheet.input({ cell: `U${row}`, label: label('Áp lực làm việc của ống'), symbol: 'PN', unit: 'bar', digits: 0, value: choice.pn, path: `${path}.pn`, role: 'default' });
    const materialProblem = context.problem(`${path}.material`);
    const T = blank
      ? sheet.blank({ cell: `T${row}`, label: label('Đường kính ngoài'), symbol: 'D', unit: 'mm', digits: 0 })
      : sheet.calc({
          cell: `T${row}`,
          label: label('Đường kính ngoài'),
          symbol: 'D',
          unit: 'mm',
          digits: 0,
          deps: { q: P, pn: U },
          compute: (v) =>
            materialProblem
              ? { reason: materialProblem }
              : (choosePipe(v.q, v.pn)?.outside ?? {
                  reason: `${title}: không có cỡ ống PPR PN${v.pn} nào cho vận tốc trong 1,0–2,0 m/s. Kiểm tra lưu lượng, vật liệu hoặc danh mục kích thước`,
                }),
          formula: 'Chọn cỡ có vận tốc 1,5–2,0 m/s (không có thì 1,0–2,0), gần 1,75 m/s nhất',
          override: { value: choice.sizeOverride, path: `${path}.sizeOverride` },
        });
    const V = blank
      ? sheet.blank({ cell: `V${row}`, label: label('Tên ống') })
      : sheet.calc({
          cell: `V${row}`,
          label: label('Tên ống'),
          deps: { s: S, t: T, u: U },
          compute: (v) => `Ống ${v.s} D${v.t} PN${v.u}`,
          excel: (r) => `"Ống "&${r.s}&" D"&${r.t}&" PN"&${r.u}`,
        });
    const Q = blank
      ? sheet.blank({ cell: `Q${row}`, label: label('Đường kính trong'), symbol: 'd', unit: 'mm', digits: 1 })
      : sheet.calc({
          cell: `Q${row}`,
          label: label('Đường kính trong'),
          symbol: 'd',
          unit: 'mm',
          digits: 1,
          deps: { name: V },
          compute: (v) =>
            PPR_PIPES.find((pipe) => pipe.name === String(v.name))?.inside ?? {
              reason: `"${v.name}" không có trong C.0 Database`,
            },
          formula: 'Tra C.0 Database theo "{name}"',
          excel: (r) => `VLOOKUP(${r.name},'${DATABASE_RANGES.sheet}'!${DATABASE_RANGES.ppr},6,FALSE)`,
        });
    const R = blank
      ? sheet.blank({ cell: `R${row}`, label: label('Vận tốc'), symbol: 'v', unit: 'm/s' })
      : sheet.calc({
          cell: `R${row}`,
          label: label('Vận tốc'),
          symbol: 'v',
          unit: 'm/s',
          deps: { q: P, d: Q },
          compute: (v) => velocity(v.q, v.d),
          formula: '{q} × 4 / (3,14159 × ({d} × 0,001)² × 1000)',
          excel: (r) => `+${r.q}*4/(3.14159*(${r.d}*0.001)^2*1000)`,
          check: (value) => (Number(value) >= 1 && Number(value) <= 2 ? 'pass' : 'fail'),
        });
    return { cells: { L, N, O, P, Q, R, S, T, U, V }, load: L, q: P, size: T, velocity: R };
  };

  /** Ô số lượng thiết bị của một tuyến: tổng các tuyến thành phần nhân hệ số cộng thiết bị thêm. */
  const countCell = (route: ColdRoute, index: number, fixture: Fixture, row: number): CalcRow => {
    const cell = `${C4_COLUMNS[fixture]}${row}`;
    const label = `${FIXTURE_LABELS[fixture]} - ${route.name}`;
    const path = `cold.routes.${index}.extra.${fixture}`;
    const extra = route.extra[fixture];
    const problem = context.problem(path);
    if (route.components.length === 0) {
      return sheet.input({ cell, label, unit: 'cái', digits: 0, value: problem ? null : (extra ?? 0), path });
    }

    const deps: Record<string, CalcRow> = {};
    const terms: { source: string; factor: number | null }[] = [];
    let failure: string | null = problem;
    route.components.forEach((component, position) => {
      const factorPath = `cold.routes.${index}.components.${position}`;
      // Kết quả chỉ chứa các tuyến đã tính, nên tham chiếu tới tuyến đứng sau (hoặc vòng) bị loại.
      const target = results.find((item) => item.id === component.routeId);
      failure ??= context.problem(`${factorPath}.routeId`) ?? context.problem(`${factorPath}.factor`);
      if (!target) failure ??= `${route.name}: chỉ được tham chiếu tuyến đứng trước`;
      else if (component.factor === null) failure ??= `Chưa nhập hệ số nhân của "${names.get(component.routeId)}" trong tuyến "${route.name}"`;
      else {
        deps[`c${position}`] = target.counts[fixture];
        terms.push({ source: `c${position}`, factor: component.factor });
      }
    });
    if (failure !== null) {
      const reason = failure;
      return sheet.calc({ cell, label, unit: 'cái', digits: 0, compute: () => ({ reason }) });
    }

    // Luôn ghi công thức, kể cả khi đang bằng 0, để sửa số thiết bị ở tuyến gốc thì tuyến ghép đổi theo.
    const added = extra ?? 0;
    return sheet.calc({
      cell,
      label,
      unit: 'cái',
      digits: 0,
      deps,
      compute: (v) => terms.reduce((sum, term) => sum + v[term.source] * term.factor!, 0) + added,
      formula: [...terms.map((t) => `{${t.source}}×${t.factor}`), ...(added ? [String(added)] : [])].join(' + '),
      excel: (r) =>
        [...terms.map((t) => (t.factor === 1 ? r[t.source] : `${r[t.source]}*${t.factor}`)), ...(added ? [String(added)] : [])].join('+'),
    });
  };

  let row = FIRST_ROW;
  let previousType: RouteType | null = null;
  const includedRows: number[] = [];

  cold.routes.forEach((route, index) => {
    if (route.type !== previousType) {
      sheet.line(row, 'section', ROUTE_SECTIONS[route.type]);
      previousType = route.type;
      row += 1;
    }
    const counts = Object.fromEntries(
      FIXTURES.map((fixture) => [fixture, countCell(route, index, fixture, row)]),
    ) as Record<Fixture, CalcRow>;
    const calc = hydraulics(row, counts, route, `cold.routes.${index}`, route.name);
    const countCells = Object.fromEntries(FIXTURES.map((f) => [C4_COLUMNS[f], counts[f]]));
    sheet.line(row, 'item', route.name, { ...countCells, ...calc.cells }, route.id);
    results.push({ id: route.id, counts, load: calc.load, q: calc.q, size: calc.size, velocity: calc.velocity });
    if (route.includeInTotal) includedRows.push(row);
    row += 1;
  });

  const included = cold.routes.map((route, i) => ({ route, result: results[i] })).filter((x) => x.route.includeInTotal);
  const contiguous = includedRows.every((value, i) => i === 0 || value === includedRows[i - 1] + 1);
  const totalRow = row;
  const totalCounts = Object.fromEntries(
    FIXTURES.map((fixture) => {
      const column = C4_COLUMNS[fixture];
      const cell = sheet.calc({
        cell: `${column}${totalRow}`,
        label: `${FIXTURE_LABELS[fixture]} - Tổng số thiết bị`,
        unit: 'cái',
        digits: 0,
        compute: () => sumRows(included.map((x) => x.result.counts[fixture])),
        formula: 'Σ các tuyến được cộng vào dòng tổng',
        excel:
          includedRows.length === 0
            ? undefined
            : () =>
                contiguous
                  ? `SUM(${column}${includedRows[0]}:${column}${includedRows[includedRows.length - 1]})`
                  : `SUM(${includedRows.map((r) => `${column}${r}`).join(',')})`,
      });
      return [fixture, cell];
    }),
  ) as Record<Fixture, CalcRow>;
  const total = hydraulics(totalRow, totalCounts, cold.total, 'cold.total', 'Tổng số thiết bị');
  sheet.line(
    totalRow,
    'total',
    'Tổng số thiết bị',
    { ...Object.fromEntries(FIXTURES.map((f) => [C4_COLUMNS[f], totalCounts[f]])), ...total.cells },
    'TOTAL',
  );

  return {
    sheet: sheet.result(),
    routes: results,
    total: { id: 'TOTAL', counts: totalCounts, load: total.load, q: total.q, size: total.size, velocity: total.velocity } as RouteRows,
  };
}

export type ColdRows = ReturnType<typeof calculateCold>;
