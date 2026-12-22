// C.2 Bể nước, đồng hồ, ống cấp tới bể. Giữ đúng số hàng/cột của workbook.
import type { ProjectInput } from '../../types/waterSystem';
import { roundUp } from '../excelMath';
import { DATABASE_RANGES, findMeter } from '../lookupTables';
import { Context, SheetBuilder } from '../rows';
import type { WaterRows } from './c1Water';
import type { PumpRows } from './c3Pump';

const PASS = 'ĐẠT';
const FAIL = 'KHÔNG ĐẠT';
const passes = (value: number | string) => (value === PASS ? ('pass' as const) : ('fail' as const));
const METER_TABLE = (range: string) => `'${DATABASE_RANGES.sheet}'!${range}`;

export function calculateTank(input: ProjectInput, context: Context, water: WaterRows, pump: PumpRows) {
  const sheet = new SheetBuilder('c2', context);
  const { tank } = input;
  const at = sheet.single.bind(sheet);

  at(sheet.link({ cell: 'E5', label: 'Lưu lượng nước trung bình ngày' }, water.J15));
  const E6 = at(sheet.link({ cell: 'E6', label: 'Tổng lưu lượng ngày' }, water.J17));

  // Bể ngầm
  const E8 = at(sheet.link({ cell: 'E8', label: 'Lưu lượng nước tổng cộng ngày trung bình' }, E6));
  const E9 = at(
    sheet.input({ cell: 'E9', label: 'Số ngày dự trữ nước', symbol: 'n1', unit: 'ngày', value: tank.reserveDays, path: 'tank.reserveDays', role: 'default' }),
  );
  const E10 = at(
    sheet.input({ cell: 'E10', label: 'Hệ số mực nước chết', unit: '%', value: tank.deadLevelPercent, path: 'tank.deadLevelPercent', role: 'default' }),
  );
  const E11 = at(
    sheet.calc({
      cell: 'E11',
      label: 'Dung tích bể ngầm tính toán',
      symbol: 'VR',
      unit: 'm³',
      deps: { q: E8, n: E9, d: E10 },
      compute: (v) => v.q * v.n * (1 + v.d / 100),
      formula: '{q} × {n} × (1 + {d} / 100)',
      excel: (r) => `${r.q}*${r.n}*(1+${r.d}/100)`,
    }),
  );
  const E12 = at(
    sheet.calc({
      cell: 'E12',
      label: 'Lựa chọn tổng thể tích bể ngầm',
      symbol: 'Vb',
      unit: 'm³',
      deps: { v: E11 },
      compute: (v) => roundUp(v.v, -1),
      formula: 'Làm tròn lên hàng chục của {v}',
      excel: (r) => `ROUNDUP(${r.v},-1)`,
      override: { value: tank.undergroundOverride, path: 'tank.undergroundOverride' },
    }),
  );
  const G14 = at(
    sheet.input({ cell: 'G14', auxiliary: true, label: 'Tỷ lệ bể nước thô', value: tank.rawShare, path: 'tank.rawShare', role: 'default' }),
  );
  const E14 = at(
    sheet.calc({
      cell: 'E14',
      label: 'Thể tích bể nước thô',
      symbol: 'Vthô',
      unit: 'm³',
      digits: 1,
      deps: { v: E12, s: G14 },
      compute: (v) => v.v * v.s,
      formula: '{v} × {s}',
      excel: (r) => (tank.rawShare === 0.5 ? `${r.v}/2` : `${r.v}*${tank.rawShare}`),
    }),
  );
  const E16 = at(
    sheet.calc({
      cell: 'E16',
      label: 'Thể tích bể nước tinh',
      symbol: 'Vtinh',
      unit: 'm³',
      digits: 1,
      deps: { v: E12, raw: E14 },
      compute: (v) => v.v - v.raw,
      formula: '{v} − {raw}',
      excel: (r) => `${r.v}-${r.raw}`,
    }),
  );

  // Bể mái: chỉ nhập và tính ở C.3, ở đây lấy kết quả (theo phản hồi của khách).
  at(sheet.link({ cell: 'E18', label: 'Dung tích toàn phần két nước', symbol: 'WA' }, pump.E6));
  const E23 = at(sheet.link({ cell: 'E23', label: 'Số két nước', symbol: 'X' }, pump.E10));
  const E24 = at(sheet.link({ cell: 'E24', label: 'Thể tích mỗi két', symbol: 'V' }, pump.E12));
  at(
    sheet.calc({
      cell: 'F24',
      label: 'Ghi chú bể mái',
      deps: { v: E24 },
      compute: (v) => `Bể mái lắp ghép ${v.v}m3`,
      excel: (r) => `"Bể mái lắp ghép "&${r.v}&"m3"`,
    }),
  );

  // Ống cấp nước vào bể
  const E26 = at(sheet.link({ cell: 'E26', label: 'Lưu lượng giờ dùng nước lớn nhất' }, water.J18));
  const E29 = at(
    sheet.input({ cell: 'E29', label: 'Đường kính ngoài ống cấp vào bể', symbol: 'D', unit: 'mm', value: tank.inlet.outside, path: 'tank.inlet.outside' }),
  );
  const G28 = at(
    sheet.input({ cell: 'G28', auxiliary: true, label: 'Bề dày ống cấp vào bể', symbol: 'e', unit: 'mm', value: tank.inlet.wall, path: 'tank.inlet.wall' }),
  );
  const E28 = at(
    sheet.calc({
      cell: 'E28',
      label: 'Đường kính trong ống cấp vào bể',
      symbol: 'd',
      unit: 'mm',
      deps: { o: E29, w: G28 },
      compute: (v) => v.o - v.w * 2,
      formula: '{o} − {w} × 2',
      excel: (r) => `${r.o}-${tank.inlet.wall}*2`,
    }),
  );
  at(
    sheet.calc({
      cell: 'E27',
      label: 'Vận tốc giả định trong ống cấp',
      symbol: 'vgt',
      unit: 'm/s',
      deps: { q: E26, d: E28 },
      compute: (v) => ((v.q / 3600) * 4) / 3.14 / (v.d / 1000) ** 2,
      formula: '{q} / 3600 × 4 / 3,14 / ({d} / 1000)²',
      excel: (r) => `${r.q}/3600*4/3.14/(${r.d}/1000)^2`,
    }),
  );
  at(sheet.input({ cell: 'F29', label: 'Vật liệu ống cấp vào bể', value: tank.inlet.material, path: 'tank.inlet.material' }));
  at(
    sheet.input({ cell: 'E30', label: 'Chiều dài ống cấp vào bể', symbol: 'L', unit: 'm', value: tank.inlet.length, path: 'tank.inlet.length', role: 'default' }),
  );

  // Đồng hồ cấp nước
  const E32 = at(
    sheet.input({
      cell: 'E32',
      label: 'Cỡ đồng hồ cấp nước',
      symbol: 'Dđh',
      unit: 'mm',
      digits: 0,
      value: tank.meterDN === null ? null : Number(tank.meterDN.replace(/^DN/, '')),
      path: 'tank.meterDN',
    }),
  );
  const F32 = at(
    sheet.calc({
      cell: 'F32',
      label: 'Ký hiệu đồng hồ',
      deps: { d: E32 },
      compute: (v) => `DN${v.d}`,
      formula: 'Tên cỡ đồng hồ theo {d}',
      excel: (r) => `"DN"&${r.d}`,
    }),
  );
  const E33 = at(sheet.link({ cell: 'E33', label: 'Lưu lượng tính toán công trình', symbol: 'Q' }, water.J18));
  const E34 = at(
    sheet.calc({
      cell: 'E34',
      label: 'Lưu lượng tính toán công trình (l/s)',
      symbol: 'q',
      unit: 'l/s',
      deps: { q: E33 },
      compute: (v) => v.q / 3.6,
      formula: '{q} / 3,6',
      excel: (r) => `${r.q}/3.6`,
    }),
  );
  const E35 = at(sheet.link({ cell: 'E35', label: 'Lưu lượng đặc trưng của đồng hồ', symbol: 'Qđtr' }, water.J23));
  const notInCatalog = (dn: number) => ({ reason: `Đồng hồ DN không có trong C.0 Database (${dn})` });
  const lookup = (cell: string, label: string, symbol: string, unit: string, key: 'min' | 'max' | 's', excel: (dn: string) => string, digits = 2) =>
    at(
      sheet.calc({
        cell,
        label,
        symbol,
        unit,
        digits,
        deps: { dn: F32 },
        compute: (v) => findMeter(String(v.dn))?.[key] ?? notInCatalog(v.dn),
        formula: 'Tra C.0 Database theo {dn}',
        excel: (r) => excel(r.dn),
      }),
    );
  const E36 = lookup('E36', 'Lưu lượng nhỏ nhất của đồng hồ', 'Qm.min', 'm³/ngày', 'min', (dn) => `VLOOKUP(${dn},${METER_TABLE(DATABASE_RANGES.meterLimits)},4,FALSE)`);
  const E37 = lookup('E37', 'Lưu lượng lớn nhất của đồng hồ', 'Qm.max', 'm³/ngày', 'max', (dn) => `VLOOKUP(${dn},${METER_TABLE(DATABASE_RANGES.meterLimits)},3,FALSE)`);
  const E38 = lookup('E38', 'Sức cản đồng hồ', 's', 'm', 's', (dn) => `VLOOKUP(${dn},${METER_TABLE(DATABASE_RANGES.meterResistance)},2,FALSE)`, 5);
  at(
    sheet.calc({
      cell: 'F35',
      label: 'Kiểm tra lưu lượng đặc trưng của đồng hồ',
      deps: { q: E35, min: E36, max: E37 },
      compute: (v) => (v.q > v.min && v.q < v.max ? PASS : FAIL),
      formula: '{min} < {q} < {max}',
      excel: (r) => `IF(AND(${r.q}>$E$36,${r.q}<$E$37),"${PASS}","${FAIL}")`,
      check: passes,
    }),
  );
  const E39 = at(
    sheet.calc({
      cell: 'E39',
      label: 'Tổn thất qua đồng hồ',
      symbol: 'h',
      unit: 'm',
      deps: { q: E34, s: E38 },
      compute: (v) => v.q ** 2 * v.s,
      formula: '{q}² × {s}',
      excel: (r) => `${r.q}^2*${r.s}`,
    }),
  );
  at(
    sheet.calc({
      cell: 'F39',
      label: 'Kiểm tra tổn thất qua đồng hồ (< 1 m)',
      deps: { h: E39 },
      compute: (v) => (v.h < 1 ? PASS : 'SAI'),
      formula: '{h} < 1',
      excel: (r) => `IF(${r.h}<1,"${PASS}","SAI")`,
      check: passes,
    }),
  );

  return { sheet: sheet.result(), E12, E14, E16, E23, E24, E32 };
}

export type TankRows = ReturnType<typeof calculateTank>;
