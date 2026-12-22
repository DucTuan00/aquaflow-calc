// C.3 Bơm chuyển lên bể mái, bơm tăng áp và bình tích áp. Giữ đúng số hàng/cột của workbook.
import type { CalcRow, PipeSegment, ProjectInput } from '../../types/waterSystem';
import { ceiling, mround, normalize, roundUp } from '../excelMath';
import { Context, missingRow, SheetBuilder } from '../rows';
import type { WaterRows } from './c1Water';
import type { ColdRows } from './c4Cold';

const OK = 'Đáp ứng';
const NOT_OK = 'Không đáp ứng';

/** Hazen-Williams: tổn thất 1000i (m/km), giữ đúng thứ tự phép tính của workbook. */
const loss = (flow: number, c: number, diameter: number) =>
  ((10.67 * (flow / 3600) ** 1.852) / (c ** 1.852 * (diameter / 1000) ** 4.8704)) * 1000;
const lossExcel = (q: string, c: string, d: string) =>
  `10.67*(${q}/3600)^1.852/((${c}^1.852)*(${d}/1000)^4.8704)*1000`;
const speed = (flow: number, diameter: number) => (((flow / 3600) * 4) / 3.14) / (diameter / 1000) ** 2;
const speedExcel = (q: string, d: string) => `${q}/3600*4/3.14/(${d}/1000)^2`;

export function calculatePump(input: ProjectInput, context: Context, water: WaterRows, cold: ColdRows) {
  const sheet = new SheetBuilder('c3', context);
  const { transfer, booster, vessel } = input.pump;
  const at = sheet.single.bind(sheet);

  /** Một đoạn ống: DN, vật liệu, đường kính trong (nhập trực tiếp hoặc từ DN ngoài và bề dày), c, L. */
  const segment = (
    pipe: PipeSegment,
    path: string,
    rows: { nominal: number; material: string; inside: number; c: number; length: number },
    title: string,
  ) => {
    const nominal = at(
      sheet.input({ cell: `E${rows.nominal}`, label: `Đường kính danh nghĩa ${title}`, symbol: 'DN', unit: 'mm', digits: 0, value: pipe.nominal, path: `${path}.nominal` }),
    );
    at(sheet.input({ cell: `${rows.material}`, label: `Vật liệu ${title}`, value: pipe.material, path: `${path}.material` }));
    let inside: CalcRow;
    if (pipe.insideMode === 'direct') {
      inside = at(
        sheet.input({ cell: `E${rows.inside}`, label: `Đường kính trong ${title}`, symbol: 'd', unit: 'mm', value: pipe.inside, path: `${path}.inside` }),
      );
    } else {
      const outside = at(
        sheet.input({ cell: `G${rows.inside}`, auxiliary: true, label: `Đường kính ngoài ${title}`, symbol: 'D', unit: 'mm', value: pipe.outside, path: `${path}.outside` }),
      );
      const wall = at(
        sheet.input({ cell: `H${rows.inside}`, auxiliary: true, label: `Bề dày ${title}`, symbol: 'e', unit: 'mm', value: pipe.wall, path: `${path}.wall` }),
      );
      inside = at(
        sheet.calc({
          cell: `E${rows.inside}`,
          label: `Đường kính trong ${title}`,
          symbol: 'd',
          unit: 'mm',
          deps: { o: outside, w: wall },
          compute: (v) => v.o - v.w * 2,
          formula: '{o} − {w} × 2',
          excel: () => `${pipe.outside}-${pipe.wall}*2`,
        }),
      );
    }
    const c = at(
      sheet.input({ cell: `E${rows.c}`, label: `Hệ số nhám ${title}`, symbol: 'c', digits: 0, value: pipe.c, path: `${path}.c`, role: 'default' }),
    );
    const length = at(
      sheet.input({ cell: `E${rows.length}`, label: `Tổng chiều dài ${title}`, symbol: 'L', unit: 'm', value: pipe.length, path: `${path}.length` }),
    );
    return { nominal, inside, c, length };
  };

  const velocityRow = (cell: string, label: string, q: CalcRow, d: CalcRow) =>
    at(
      sheet.calc({
        cell,
        label,
        symbol: 'v',
        unit: 'm/s',
        deps: { q, d },
        compute: (v) => speed(v.q, v.d),
        formula: '{q} / 3600 × 4 / 3,14 / ({d} / 1000)²',
        excel: (r) => speedExcel(r.q, r.d),
      }),
    );
  const lossRow = (cell: string, label: string, q: CalcRow, c: CalcRow, d: CalcRow) =>
    at(
      sheet.calc({
        cell,
        label,
        symbol: '1000i',
        unit: 'm/km',
        deps: { q, c, d },
        compute: (v) => loss(v.q, v.c, v.d),
        formula: '10,67 × ({q}/3600)^1,852 / ({c}^1,852 × ({d}/1000)^4,8704) × 1000',
        excel: (r) => lossExcel(r.q, r.c, r.d),
      }),
    );

  /** Khối cột áp, dùng chung cho bơm chuyển (hàng 35–43) và bơm tăng áp (hàng 65–73). */
  const head = (
    pump: typeof transfer | typeof booster,
    path: string,
    start: number,
    parts: {
      suction: { loss: CalcRow; length: CalcRow };
      discharge: { loss: CalcRow; length: CalcRow };
      dischargeExcel: (length: string, loss: string) => string;
    },
  ) => {
    const unitName = path.endsWith('booster') ? 'bơm tăng áp' : 'bơm chuyển';
    const row = (offset: number) => `E${start + offset}`;
    const ratioRow = (offset: number, label: string, value: number | null, key: string) =>
      at(sheet.input({ cell: `G${start + offset}`, auxiliary: true, label, value, path: `${path}.${key}`, role: 'default' }));

    const staticHead = at(
      sheet.input({ cell: row(0), label: `Chiều cao hình học từ đầu hút đến đầu xả - ${unitName}`, symbol: 'Hhh', unit: 'm', value: pump.staticHead, path: `${path}.staticHead` }),
    );
    const suctionLoss = at(
      sheet.calc({
        cell: row(1),
        label: `Tổn thất chiều dài ống hút - ${unitName}`,
        symbol: 'Hh',
        unit: 'm',
        deps: { l: parts.suction.length, i: parts.suction.loss },
        compute: (v) => (v.l * v.i) / 1000,
        formula: '{l} × {i} / 1000',
        excel: (r) => `${r.l}*${r.i}/1000`,
      }),
    );
    const dischargeLoss = at(
      sheet.calc({
        cell: row(2),
        label: `Tổn thất chiều dài ống đẩy - ${unitName}`,
        symbol: 'Hd',
        unit: 'm',
        deps: { l: parts.discharge.length, i: parts.discharge.loss },
        compute: (v) => (v.i * v.l) / 1000,
        formula: '{i} × {l} / 1000',
        excel: (r) => parts.dischargeExcel(r.l, r.i),
      }),
    );
    const localRatio = ratioRow(3, `Tỷ lệ tổn thất cục bộ trên tổn thất dọc đường - ${unitName}`, pump.localLossRatio, 'localLossRatio');
    const localLoss = at(
      sheet.calc({
        cell: row(3),
        label: `Tổn thất cục bộ - ${unitName}`,
        symbol: 'Hcb',
        unit: 'm',
        deps: { k: localRatio, d: dischargeLoss, s: suctionLoss },
        compute: (v) => v.k * (v.d + v.s),
        formula: '{k} × ({d} + {s})',
        excel: (r) => `${pump.localLossRatio}*(${r.d}+${r.s})`,
      }),
    );
    const freeHead = at(
      sheet.input({ cell: row(4), label: `Áp lực tự do - ${unitName}`, symbol: 'Htd', unit: 'm', value: pump.freeHead, path: `${path}.freeHead`, role: 'default' }),
    );
    const sum = at(
      sheet.calc({
        cell: row(5),
        label: `Tổng cột áp tính toán - ${unitName}`,
        symbol: 'H∑',
        unit: 'm',
        deps: { a: staticHead, b: suctionLoss, c: dischargeLoss, d: localLoss, e: freeHead },
        compute: (v) => v.a + v.b + v.c + v.d + v.e,
        formula: '{a} + {b} + {c} + {d} + {e}',
        excel: (r) => `SUM(${r.a}:${r.e})`,
      }),
    );
    const reserveRatio = ratioRow(6, `Tỷ lệ tổn thất dự phòng - ${unitName}`, pump.reserveRatio, 'reserveRatio');
    const percent = pump.reserveRatio === null ? 0 : normalize(pump.reserveRatio * 100);
    const reserve = at(
      sheet.calc({
        cell: row(6),
        label: `Tổn thất dự phòng - ${unitName}`,
        symbol: 'Hdp',
        unit: 'm',
        deps: { h: sum, k: reserveRatio },
        compute: (v) => (v.h * percent) / 100,
        formula: '{h} × {k}',
        excel: (r) => `${r.h}*${percent}/100`,
      }),
    );
    const required = at(
      sheet.calc({
        cell: row(7),
        label: `Cột áp bơm yêu cầu - ${unitName}`,
        symbol: 'Hb',
        unit: 'm',
        deps: { h: sum, r: reserve },
        compute: (v) => v.h + v.r,
        formula: '{h} + {r}',
        excel: (r) => `${r.h}+${r.r}`,
      }),
    );
    const selected = at(
      sheet.calc({
        cell: row(8),
        label: `Cột áp của bơm chọn - ${unitName}`,
        symbol: 'Hpump',
        unit: 'm',
        deps: { h: required },
        compute: (v) => roundUp(v.h, 0),
        formula: 'Làm tròn lên của {h}',
        excel: (r) => `ROUNDUP(${r.h},0)`,
        override: { value: pump.headOverride, path: `${path}.headOverride` },
      }),
    );
    at(
      sheet.calc({
        cell: `F${start + 8}`,
        label: `Kiểm tra cột áp bơm chọn - ${unitName}`,
        deps: { p: selected, h: required },
        compute: (v) => (v.p < v.h ? NOT_OK : OK),
        formula: '{p} ≥ {h}',
        excel: (r) => `IF(${r.p}<${r.h},"${NOT_OK}","${OK}")`,
        check: (value) => (value === OK ? 'pass' : 'fail'),
      }),
    );
    return selected;
  };

  // A. Bể nước mái: nơi duy nhất nhập và tính bể mái; C.2 lấy kết quả từ đây.
  const { tank } = input;
  const E7 = at(sheet.link({ cell: 'E7', label: 'Lưu lượng nước ngày đêm', symbol: 'Qngđ' }, water.J23));
  const E8 = at(
    sheet.input({ cell: 'E8', label: 'Số lần đóng mở bơm trong ngày', symbol: 'n', unit: 'lần', digits: 0, value: tank.pumpStarts, path: 'tank.pumpStarts', role: 'default' }),
  );
  const E9 = at(
    sheet.input({ cell: 'E9', label: 'Hệ số dự trữ két', symbol: 'K', value: tank.roofFactor, path: 'tank.roofFactor', role: 'default' }),
  );
  const E10 = at(
    sheet.input({ cell: 'E10', label: 'Số két nước', symbol: 'X', unit: 'két', digits: 0, value: tank.roofTankCount, path: 'tank.roofTankCount' }),
  );
  const E6 = at(
    sheet.calc({
      cell: 'E6',
      label: 'Dung tích toàn phần két nước',
      symbol: 'Wbc',
      unit: 'm³',
      deps: { k: E9, q: E7, n: E8 },
      compute: (v) => v.k * (v.q / v.n),
      formula: '{k} × ({q} / {n})',
      excel: (r) => `${r.k}*(${r.q}/${r.n})`,
    }),
  );
  const E11 = at(
    sheet.calc({
      cell: 'E11',
      label: 'Thể tích mỗi két',
      symbol: 'V',
      unit: 'm³',
      deps: { w: E6, x: E10 },
      compute: (v) => v.w / v.x,
      formula: '{w} / {x}',
      excel: (r) => `${r.w}/${r.x}`,
    }),
  );
  const E12 = at(
    sheet.calc({
      cell: 'E12',
      label: 'Chọn thể tích bể nước mái',
      symbol: 'Vchọn',
      unit: 'm³',
      digits: 1,
      deps: { v: E11 },
      compute: (v) => ceiling(v.v, 10),
      formula: 'Làm tròn lên bội số 10 của {v}',
      excel: (r) => `CEILING(${r.v},10)`,
      override: { value: tank.roofTankOverride, path: 'tank.roofTankOverride' },
    }),
  );

  // Bơm chuyển
  const E14 = at(sheet.link({ cell: 'E14', label: 'Lưu lượng giờ dùng nước lớn nhất', unit: 'm³/h' }, water.J18));
  at(sheet.link({ cell: 'E15', label: 'Hệ số dùng nước giờ lớn nhất' }, water.J20));
  at(sheet.link({ cell: 'E16', label: 'Hệ số tiện nghi của công trình' }, water.J21));
  at(sheet.link({ cell: 'E17', label: 'Hệ số số dân cư trong khu vực' }, water.J22));
  const E18 = at(
    sheet.input({ cell: 'E18', label: 'Số bơm chuyển hoạt động đồng thời', symbol: 'n', unit: 'bơm', digits: 0, value: transfer.running, path: 'pump.transfer.running' }),
  );
  at(
    sheet.input({ cell: 'G18', auxiliary: true, label: 'Số bơm chuyển dự phòng', unit: 'bơm', digits: 0, value: transfer.standby, path: 'pump.transfer.standby', role: 'default' }),
  );
  const E19 = at(
    sheet.calc({
      cell: 'E19',
      label: 'Lưu lượng 1 bơm chuyển',
      symbol: 'Q',
      unit: 'm³/h',
      digits: 1,
      deps: { q: E14, n: E18 },
      compute: (v) => roundUp(v.q / v.n, 0),
      formula: 'Làm tròn lên của {q} / {n}',
      excel: (r) => `ROUNDUP(${r.q}/${r.n},0)`,
      override: { value: transfer.flowOverride, path: 'pump.transfer.flowOverride' },
    }),
  );

  const discharge = segment(transfer.discharge, 'pump.transfer.discharge', { nominal: 21, material: 'F21', inside: 22, c: 24, length: 26 }, 'ống đẩy bơm chuyển');
  velocityRow('E23', 'Vận tốc ống đẩy bơm chuyển', E19, discharge.inside);
  const E25 = lossRow('E25', 'Tổn thất 1000i ống đẩy bơm chuyển', E19, discharge.c, discharge.inside);
  const suction = segment(transfer.suction, 'pump.transfer.suction', { nominal: 28, material: 'F28', inside: 29, c: 31, length: 33 }, 'ống hút bơm chuyển');
  velocityRow('E30', 'Vận tốc ống hút bơm chuyển', E19, suction.inside);
  const E32 = lossRow('E32', 'Tổn thất 1000i ống hút bơm chuyển', E19, suction.c, suction.inside);
  const transferHead = head(transfer, 'pump.transfer', 35, {
    suction: { loss: E32, length: suction.length },
    discharge: { loss: E25, length: discharge.length },
    dischargeExcel: (l, i) => `${l}*${i}/1000`,
  });

  // C. Bơm tăng áp
  const route = cold.routes.find((item) => item.id === booster.sourceRouteId);
  const routeName = input.cold.routes.find((item) => item.id === booster.sourceRouteId)?.name;
  at(
    sheet.input({ cell: 'G46', auxiliary: true, label: 'Tuyến cấp bởi bơm tăng áp', value: routeName ?? null, path: 'pump.booster.sourceRouteId' }),
  );
  const source = route?.q ?? missingRow('c4', 'Lưu lượng tuyến tăng áp', 'Chưa chọn tuyến C.4 cấp bởi bơm tăng áp');
  const E46 = at(sheet.link({ cell: 'E46', label: 'Tổng lưu lượng cho bơm tăng áp', symbol: 'Qr', unit: 'l/s' }, source));
  const E47 = at(
    sheet.calc({
      cell: 'E47',
      label: 'Tổng lưu lượng cho bơm tăng áp (m³/h)',
      symbol: 'Qr',
      unit: 'm³/h',
      deps: { q: E46 },
      compute: (v) => v.q * 3.6,
      formula: '{q} × 3,6',
      excel: (r) => `${r.q}*3.6`,
    }),
  );
  at(
    sheet.input({ cell: 'G48', auxiliary: true, label: 'Số bơm tăng áp', unit: 'bơm', digits: 0, value: booster.pumpCount, path: 'pump.booster.pumpCount', role: 'default' }),
  );
  const E48 = at(sheet.link({ cell: 'E48', label: 'Lưu lượng của cụm bơm tăng áp', symbol: 'Qpr', unit: 'm³/h' }, E47));
  const E49 = at(
    sheet.calc({
      cell: 'E49',
      label: 'Lưu lượng 1 bơm tăng áp',
      symbol: 'Qpump',
      unit: 'm³/h',
      digits: 1,
      deps: { q: E48 },
      compute: (v) => roundUp(v.q, 0),
      formula: 'Làm tròn lên của {q}',
      excel: (r) => `ROUNDUP(${r.q},0)`,
      override: { value: booster.flowOverride, path: 'pump.booster.flowOverride' },
    }),
  );

  const boosterDischarge = segment(booster.discharge, 'pump.booster.discharge', { nominal: 51, material: 'F51', inside: 52, c: 54, length: 56 }, 'ống đẩy bơm tăng áp');
  velocityRow('E53', 'Vận tốc ống đẩy bơm tăng áp', E49, boosterDischarge.inside);
  const E55 = lossRow('E55', 'Tổn thất 1000i ống đẩy bơm tăng áp', E49, boosterDischarge.c, boosterDischarge.inside);
  const boosterSuction = segment(booster.suction, 'pump.booster.suction', { nominal: 58, material: 'F58', inside: 59, c: 61, length: 63 }, 'ống hút bơm tăng áp');
  velocityRow('E60', 'Vận tốc ống hút bơm tăng áp', E49, boosterSuction.inside);
  const E62 = lossRow('E62', 'Tổn thất 1000i ống hút bơm tăng áp', E49, boosterSuction.c, boosterSuction.inside);
  const boosterHead = head(booster, 'pump.booster', 65, {
    suction: { loss: E62, length: boosterSuction.length },
    discharge: { loss: E55, length: boosterDischarge.length },
    dischargeExcel: (l, i) => `(${i}*${l})/1000`,
  });

  // Bình tích áp
  const E76 = at(
    sheet.input({ cell: 'E76', label: 'Số lần khởi động trong 1 giờ của bơm', symbol: 'n', unit: 'lần', digits: 0, value: vessel.startsPerHour, path: 'pump.vessel.startsPerHour', role: 'default' }),
  );
  const E75 = at(
    sheet.calc({
      cell: 'E75',
      label: 'Dung tích điều hòa của két',
      symbol: 'W',
      unit: 'm³',
      digits: 5,
      deps: { q: E49, n: E76 },
      compute: (v) => v.q / 4 / v.n,
      formula: '{q} / 4 / {n}',
      excel: (r) => `${r.q}/4/${r.n}`,
    }),
  );
  const E77 = at(
    sheet.input({ cell: 'E77', label: 'Áp lực mở bơm', symbol: 'P1', unit: 'bar', value: vessel.p1, path: 'pump.vessel.p1', role: 'default' }),
  );
  const E78 = at(
    sheet.input({ cell: 'E78', label: 'Áp lực đóng bơm', symbol: 'P2', unit: 'bar', value: vessel.p2, path: 'pump.vessel.p2', role: 'default' }),
  );
  const E79 = at(
    sheet.calc({
      cell: 'E79',
      label: 'Thể tích tính toán của bình tích áp',
      symbol: 'Vk',
      unit: 'lít',
      deps: { w: E75, p1: E77, p2: E78 },
      compute: (v) => (v.w * 1000) / ((v.p1 - v.p2) / v.p1),
      formula: '{w} × 1000 / (({p1} − {p2}) / {p1})',
      excel: (r) => `${r.w}*1000/((${r.p1}-${r.p2})/${r.p1})`,
    }),
  );
  const E80 = at(
    sheet.calc({
      cell: 'E80',
      label: 'Lựa chọn thể tích bình tích áp',
      symbol: 'Vt',
      unit: 'lít',
      digits: 0,
      deps: { v: E79 },
      compute: (v) => mround(roundUp(v.v, -1), 50),
      formula: 'Làm tròn lên hàng chục của {v} rồi về bội số 50',
      excel: (r) => `MROUND(ROUNDUP(${r.v},-1),50)`,
      override: { value: vessel.volumeOverride, path: 'pump.vessel.volumeOverride' },
    }),
  );
  at(
    sheet.calc({
      cell: 'F80',
      label: 'Kiểm tra thể tích bình tích áp',
      deps: { s: E80, v: E79 },
      compute: (v) => (v.s < v.v ? NOT_OK : OK),
      formula: '{s} ≥ {v}',
      excel: (r) => `IF(${r.s}<${r.v},"${NOT_OK}","${OK}")`,
      check: (value) => (value === OK ? 'pass' : 'fail'),
    }),
  );
  at(sheet.input({ cell: 'E81', label: 'Áp suất làm việc của bình tích áp', symbol: 'PN', value: vessel.pn, path: 'pump.vessel.pn', role: 'default' }));

  return { sheet: sheet.result(), E6, E10, E12, E19, E49, E80, transferHead, boosterHead };
}

export type PumpRows = ReturnType<typeof calculatePump>;
