import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject } from '../constants/defaults';
import type { CalcRow, DrainFixture, ProjectInput, ProjectResult, SheetId } from '../types/waterSystem';
import { calculateProject } from './calculations';
import { MIN_DRAIN_SIZE } from './lookupTables';
import { interpolateBeta } from './sheets/c1Water';
import { choosePipe } from './sheets/c4Cold';
import { METER_OPTIONS } from './lookupTables';

function run(change?: (project: ProjectInput) => void): ProjectResult {
  const project = createSampleProject();
  change?.(project);
  return calculateProject(project);
}

function cell(result: ProjectResult, sheet: SheetId, address: string): CalcRow {
  const row = result.sheets[sheet].rows.find((item) => item.cell === address);
  if (!row) throw new Error(`Không có dòng ${sheet}!${address}`);
  return row;
}

const value = (result: ProjectResult, sheet: SheetId, address: string) => cell(result, sheet, address).value;

const allRows = (result: ProjectResult) => Object.values(result.sheets).flatMap((sheet) => sheet.rows);

function expectCells(result: ProjectResult, sheet: SheetId, expected: Record<string, number | string>) {
  for (const [address, wanted] of Object.entries(expected)) {
    const actual = value(result, sheet, address);
    if (typeof wanted === 'number') expect(actual, `${sheet}!${address}`).toBeCloseTo(wanted, 8);
    else expect(actual, `${sheet}!${address}`).toBe(wanted);
  }
}

describe('dự án mẫu', () => {
  const result = run();

  it('không có lỗi nhập liệu và không có số không hữu hạn', () => {
    expect(result.issues).toEqual([]);
    for (const row of allRows(result)) {
      if (typeof row.value === 'number') expect(Number.isFinite(row.value), row.key).toBe(true);
      expect(row.reason, row.key).toBeNull();
    }
  });

  it('C.1 và C.2', () => {
    expectCells(result, 'c1', {
      G6: 556, J6: 162.3432, J11: 10.9395, J15: 173.2827, J17: 190.61097, J18: 30.14169390804,
      J19: 8.372692752233334, J20: 3.16264, J22: 2.4328, J23: 228.733164, K18: 28.238820392639997, K19: 7.844116775733332,
      K23: 214.293024,
    });
    expectCells(result, 'c2', {
      E11: 314.5081005, E12: 320, E14: 160, E16: 160, E18: 68.6199492, E24: 70, F24: 'Bể mái lắp ghép 70m3',
      E27: 1.7003766579602342, E28: 79.2, F32: 'DN80', F35: 'ĐẠT', E39: 0.14511110672123226, F39: 'ĐẠT',
    });
  });

  it('C.3', () => {
    expectCells(result, 'c3', {
      E6: 68.6199492, E12: 70, E19: 31, E23: 1.6000327158173262, E25: 31.542053979405683, E32: 8.569677371533668,
      E43: 93, F43: 'Đáp ứng', E49: 11, E53: 1.413295170556568, E60: 0.9907465120253136, E73: 18,
      E79: 137.5, E80: 150,
    });
  });

  it('C.4 và C.5', () => {
    expectCells(result, 'c4', {
      L7: 8, P7: 0.5289810810682429, T7: 25, R7: 1.6184164737865703, L14: 312, P14: 2.9317754864053143,
      T14: 63, L19: 57.75, T19: 40, D20: 415, J20: 622, L20: 1617.75, P20: 6.33483514866462, T20: 90,
      V20: 'Ống PPR D90 PN10',
    });
    expectCells(result, 'c5', {
      F7: 91, I7: 110, I14: 90, I17: 90, F21: 1452.5, I21: 200, F39: 2006.25, I39: 200, F43: 1452.5, F53: 390, I53: 140,
      K53: 'Ống uPVC D140 PN8',
    });
  });

  it('C.6, C.7, C.8', () => {
    expectCells(result, 'c6', {
      H9: 42.35404, T9: 3, P9: 2, T7: 1, E11: 9.2, I11: 1, K11: 1, H12: 14.266623999999998, T12: 1, E14: 6.266666666666667,
      I14: 1, K14: 1, H14: 0.6073653333333333,
    });
    expectCells(result, 'c7', { D6: 128.5758144, D7: 101, D8: 39 });
    expectCells(result, 'c8', { D6: 222.4, D5: 12, D10: 5 });
  });

  it('đổi đường kính ống đứng mái sang DN200 tự cập nhật lưu lượng tải và công thức Excel', () => {
    const changed = run((p) => {
      p.storm.roofTotalDevices = p.storm.roofTotalDevices.map((d) =>
        d.type === 'stack' ? { ...d, dn: 200 } : d,
      );
    });
    const dn200Row = changed.sheets.c6.rows.find((row) => row.cell === 'U9');
    expect(dn200Row).toMatchObject({ value: 1, excel: 'ROUNDUP(H9/$AF$10,0)' });
    expect(dn200Row?.formula).toContain('80');
  });

  it('ống ngang của tổng mái được tính dù workbook để cột ẩn', () => {
    expectCells(result, 'c6', { Q9: 4, R9: 2, S9: 1 });
  });

  it('tiểu được cộng vào trục gom xí, ống ngang gom xí và thông hơi', () => {
    expect(cell(result, 'c5', 'D20')).toMatchObject({ role: 'linked', value: 0, source: 'Từ C.4 · H20' });
    expect(value(result, 'c5', 'F20')).toBe(0);

    // Tuyến thứ 7 (trục C2) được cộng vào dòng tổng của C.4.
    const changed = run((p) => {
      p.cold.routes[6].extra.urinal = 100;
    });
    expectCells(changed, 'c5', { F20: 400, F21: 1852.5, F34: 400, F42: 400, F43: 1852.5 });
    expect(cell(changed, 'c5', 'F21').excel).toBe('SUM(F19:F20)');
    expect(cell(changed, 'c5', 'F43').excel).toBe('SUM(F41:F42)');
  });

  it('dòng kiểm tra quy về ba trạng thái', () => {
    expect(cell(result, 'c2', 'F35').status).toBe('pass');
    expect(result.sheets.c2.status).toBe('pass');
    expect(result.sheets.c4.status).toBe('pass');
  });

  it('dòng liên kết ghi nguồn và công thức Excel', () => {
    expect(cell(result, 'c2', 'E5')).toMatchObject({ role: 'linked', source: 'Từ C.1 · J15', excel: "'C.1 Water'!J15" });
    expect(cell(result, 'c2', 'E24')).toMatchObject({ role: 'linked', source: 'Từ C.3 · E12', excel: "'C.3 Pump'!E12", path: null });
    expect(cell(result, 'c4', 'D11').excel).toBe('D7*13');
    expect(cell(result, 'c4', 'J19').excel).toBe('J8+J12+12');
    expect(cell(result, 'c2', 'E11').substitution).toBe('190,611 × 1,5 × (1 + 10 / 100) = 314,51');
  });
});

describe('dự án trống', () => {
  const result = calculateProject(createEmptyProject());

  it('không báo lỗi nhập liệu, không crash, không NaN', () => {
    expect(result.issues).toEqual([]);
    for (const row of allRows(result)) {
      if (typeof row.value === 'number') expect(Number.isFinite(row.value), row.key).toBe(true);
      if (row.value === null && row.reason) expect(row.status, row.key).toBe('check');
    }
  });

  it('kết quả phụ thuộc đều là "cần kiểm tra dữ liệu" kèm lý do', () => {
    for (const [sheet, address] of [
      ['c1', 'J19'], ['c2', 'E12'], ['c3', 'E19'], ['c3', 'E73'], ['c6', 'H9'], ['c7', 'D7'], ['c8', 'D5'],
    ] as const) {
      const row = cell(result, sheet, address);
      expect(row.value, `${sheet}!${address}`).toBeNull();
      expect(row.reason, `${sheet}!${address}`).toBeTruthy();
    }
    expect(Object.values(result.sheets).map((s) => s.status)).toEqual(Array(8).fill('check'));
  });

  it('giữ khung và giá trị mặc định', () => {
    const empty = createEmptyProject();
    const sample = createSampleProject();
    expect(empty.cold.routes.map((r) => r.id)).toEqual(sample.cold.routes.map((r) => r.id));
    expect(empty.water.alphaMax).toBe(1.3);
    expect(empty.info.floors).toBeNull();
    expect(JSON.stringify(empty)).not.toContain('7293');
  });
});

describe('thiếu và sai dữ liệu', () => {
  it('thiếu định mức lan xuống mọi kết quả phụ thuộc kèm lý do gốc', () => {
    const result = run((p) => {
      p.water.areas[2].rate = null;
    });
    for (const [sheet, address] of [
      ['c1', 'J9'], ['c1', 'J18'], ['c2', 'E24'], ['c3', 'E19'], ['c7', 'D8'],
    ] as const) {
      expect(cell(result, sheet, address).reason).toContain('Mức tiêu thụ - Shophouse');
    }
    // Phần không phụ thuộc vẫn tính được.
    expect(value(result, 'c3', 'E80')).toBe(150);
    expect(value(result, 'c1', 'J7')).toBeCloseTo(111.2);
    expect(value(result, 'c8', 'D5')).toBe(12);
    expect(value(result, 'c4', 'T7')).toBe(25);
  });

  it('giá trị sai quy tắc bị bỏ, không sinh số', () => {
    const result = run((p) => {
      p.tank.pumpStarts = 0;
      p.water.areas[0].people = -5;
    });
    expect(result.issues.map((i) => i.path).sort()).toEqual(['tank.pumpStarts', 'water.areas.0.people']);
    expect(result.issues[0]).toMatchObject({ cause: expect.any(String), fix: expect.any(String) });
    expect(result.issues.map((i) => i.field)).toContain('Số người (Khu vực "Căn hộ")');
    expect(cell(result, 'c3', 'E6').value).toBeNull();
    expect(cell(result, 'c3', 'E6').reason).toContain('Số người');
    expect(cell(result, 'c3', 'E8').reason).toContain('Phải lớn hơn 0');
  });

  it('P1 phải lớn hơn P2', () => {
    const result = run((p) => {
      p.pump.vessel.p1 = 0.5;
    });
    expect(value(result, 'c3', 'E80')).toBeNull();
    expect(cell(result, 'c3', 'E79').reason).toContain('P1 phải lớn hơn P2');
  });

  it('βmax ngoài khoảng workbook nội suy', () => {
    expect(interpolateBeta(100)).toBe(4.5);
    expect(interpolateBeta(20000)).toBe(1.2);
    expect(interpolateBeta(99)).toBeNull();
    expect(interpolateBeta(20001)).toBeNull();

    for (const people of [50, 30000]) {
      const change = (p: ProjectInput) => {
        p.water.areas[0].people = people;
      };
      const result = run(change);
      expect(value(result, 'c1', 'J22')).toBeNull();
      expect(cell(result, 'c1', 'J22').reason).toContain('nhập tay βmax');
      expect(value(result, 'c2', 'E32')).toBe(80);

      const manual = run((p) => {
        change(p);
        p.water.betaMaxOverride = 2;
      });
      expect(cell(manual, 'c1', 'J22')).toMatchObject({ value: 2, role: 'override', excel: null });
      expect(value(manual, 'c1', 'J20')).toBeCloseTo(2.6);
    }
  });

  it('định mức không có trong bảng trị số a', () => {
    const result = run((p) => {
      p.water.areas[0].rate = 180;
    });
    expect(value(result, 'c4', 'N7')).toBeNull();
    expect(cell(result, 'c4', 'T7').reason).toContain('trị số a');
    expect(value(result, 'c3', 'E49')).toBeNull();

    const manual = run((p) => {
      p.water.areas[0].rate = 180;
      p.cold.aOverride = 2.14;
    });
    expect(value(manual, 'c4', 'T7')).toBe(25);
  });

  it('không có cỡ ống phù hợp', () => {
    expect(choosePipe(500, 10)).toBeNull();
    const result = run((p) => {
      p.cold.routes[0].extra.tap = 100000;
    });
    expect(value(result, 'c4', 'T7')).toBeNull();
    expect(cell(result, 'c4', 'T7').reason).toContain('không có cỡ ống');
    expect(value(result, 'c4', 'R7')).toBeNull();
    expect(result.sheets.c4.status).toBe('check');
  });

  it('cỡ ống chọn tay được kiểm tra vận tốc', () => {
    const result = run((p) => {
      p.cold.routes[0].sizeOverride = 20;
    });
    expect(cell(result, 'c4', 'T7')).toMatchObject({ value: 20, role: 'override', excel: null });
    expect(cell(result, 'c4', 'R7').status).toBe('fail');
  });

  it('tuyến không có thiết bị thì để trống, không phải lỗi', () => {
    const result = run((p) => {
      p.cold.routes[1].extra = { ...p.cold.routes[1].extra, lavabo: null, toilet: null, tap: null };
    });
    expect(value(result, 'c4', 'L8')).toBe(0);
    for (const address of ['P8', 'T8', 'R8']) {
      expect(cell(result, 'c4', address)).toMatchObject({ value: null, reason: null, status: null });
    }
  });

  it('tham chiếu tuyến đứng sau, vòng hoặc đã xóa', () => {
    for (const routeId of ['c5', 'tang-dh', 'khong-co']) {
      const result = run((p) => {
        p.cold.routes[3].components = [{ routeId, factor: 1 }];
      });
      expect(result.issues.map((i) => i.path)).toContain('cold.routes.3.components.0.routeId');
      expect(value(result, 'c4', 'I11')).toBeNull();
      expect(value(result, 'c4', 'T14')).toBeNull();
      expect(cell(result, 'c3', 'E46').reason).toBeTruthy();
    }
  });

  it('phải có đúng một khu căn hộ', () => {
    const result = run((p) => {
      p.water.areas[0].isResidential = false;
    });
    expect(result.issues.map((i) => i.path)).toContain('water.areas');
    expect(value(result, 'c8', 'D6')).toBeNull();
    expect(value(result, 'c4', 'N7')).toBeNull();
  });
});

describe('thoát nước: điều kiện sức tải', () => {
  /** Nhập tay số lượng của một thiết bị duy nhất cho một trục. */
  const single = (id: string, fixture: DrainFixture, count: number, size: number | null = null) =>
    run((p) => {
      const group = p.drainage.groups.find((g) => g.id === id)!;
      group.items = [{ fixture, countSource: null, manualCount: count }];
      group.sizeOverride = size;
    });
  /** Ô đường kính (cột I) của một trục: hàng tổng của trục đó. */
  const size = (result: ProjectResult, id: string) => result.sheets.c5.lines.find((l) => l.id === id && l.kind === 'total')!.cells.I;

  it('sức tải bằng đúng tổng đương lượng thì đạt', () => {
    // 16 × 3 = 48 bằng đúng sức tải ống đứng cỡ 76 (D90); 17 máy giặt mới phải lên cỡ kế tiếp.
    expect(size(single('giat-dh', 'washer', 16), 'giat-dh').value).toBe(90);
    expect(size(single('giat-dh', 'washer', 17), 'giat-dh').value).toBe(110);
    expect(size(single('giat-dh', 'washer', 16, 90), 'giat-dh').status).toBe('pass');
    // Ống ngang: 72 × 3 = 216 bằng đúng sức tải cỡ 100 (D110).
    expect(size(single('giat-ngang', 'washer', 72), 'giat-ngang').value).toBe(110);
    expect(size(single('giat-ngang', 'washer', 73), 'giat-ngang').value).toBe(140);
    expect(size(single('giat-ngang', 'washer', 72, 110), 'giat-ngang').status).toBe('pass');
    expect(size(single('giat-ngang', 'washer', 73, 110), 'giat-ngang').status).toBe('fail');
  });

  it('ống đứng tự chọn không nhỏ hơn D110 (xí, tiểu) hoặc D90 (nước xám)', () => {
    expect(MIN_DRAIN_SIZE).toEqual({ blackWaterStack: 110, greyWaterStack: 90, toiletHorizontal: 110 });
    for (const [id, fixture, wanted] of [
      ['xi-dh', 'toilet', 110], ['xi-dh', 'urinal', 110], ['xi-gom', 'toilet', 110],
      ['rua-dh', 'lavabo', 90], ['giat-dh', 'washer', 90], ['bep-dh', 'sink', 90], ['bep-gom', 'sink', 90],
    ] as const) {
      const row = size(single(id, fixture, 1), id);
      expect(row, `${id} ${fixture}`).toMatchObject({ value: wanted, status: 'pass', reason: null });
      expect(row.formula).toContain(`không nhỏ hơn D${wanted}`);
    }
  });

  it('ống ngang thoát xí không nhỏ hơn D110, ống ngang khác và thông hơi không giới hạn', () => {
    // 1 xí = 3,5 đương lượng: đủ tải từ D63 nhưng phải lên D110.
    const toilet = size(single('xi-ngang', 'toilet', 1), 'xi-ngang');
    expect(toilet).toMatchObject({ value: 110, status: 'pass', reason: null });
    expect(toilet.formula).toContain('không nhỏ hơn D110');
    for (const [id, fixture] of [
      ['xi-ngang', 'urinal'], ['rua-ngang', 'lavabo'], ['giat-ngang', 'washer'], ['bep-ngang', 'sink'],
    ] as const) {
      const row = size(single(id, fixture, 1), id);
      expect(Number(row.value), `${id} ${fixture}`).toBeLessThan(90);
      expect(row.formula, `${id} ${fixture}`).not.toContain('không nhỏ hơn');
    }
    expect(size(single('thong-hoi', 'toilet', 1), 'thong-hoi').value).toBe(50);
  });

  it('chọn tay nhỏ hơn mức tối thiểu thì không đạt dù đủ sức tải', () => {
    const toilet = size(single('xi-dh', 'toilet', 1, 90), 'xi-dh');
    expect(toilet).toMatchObject({ value: 90, role: 'override', status: 'fail' });
    expect(toilet.reason).toContain('tối thiểu D110');
    expect(size(single('bep-dh', 'sink', 1, 75), 'bep-dh').reason).toContain('tối thiểu D90');
    expect(size(single('bep-dh', 'sink', 1, 90), 'bep-dh')).toMatchObject({ status: 'pass', reason: null });
    const branch = size(single('xi-ngang', 'toilet', 1, 90), 'xi-ngang');
    expect(branch).toMatchObject({ value: 90, status: 'fail' });
    expect(branch.reason).toContain('tối thiểu D110 của ống ngang thoát xí');
  });

  it('vượt bảng 7-5 hoặc không có tải', () => {
    const over = size(single('giat-dh', 'washer', 5000), 'giat-dh');
    expect(over.value).toBeNull();
    expect(over.reason).toContain('vượt sức tải');
    expect(size(single('giat-dh', 'washer', 0), 'giat-dh')).toMatchObject({ value: null, reason: null });
  });
});

describe('lựa chọn khác', () => {
  it('nhập tay thể tích bể và cột áp', () => {
    const result = run((p) => {
      p.tank.undergroundOverride = 400;
      p.pump.transfer.headOverride = 90;
    });
    expect(value(result, 'c2', 'E14')).toBe(200);
    expect(cell(result, 'c3', 'F43')).toMatchObject({ value: 'Không đáp ứng', status: 'fail' });
  });

  it('mọi cỡ đồng hồ trong danh mục đều tính được', () => {
    for (const meterDN of METER_OPTIONS) {
      const result = run((p) => {
        p.tank.meterDN = meterDN;
      });
      expect(value(result, 'c2', 'E39'), meterDN).toBeTypeOf('number');
    }
  });

  it('thêm khu vực thì hàng C.1 dịch xuống và tổng vẫn đúng', () => {
    const result = run((p) => {
      p.water.areas.push({
        ...p.water.areas[0],
        id: 'them',
        name: 'Khu thêm',
        isResidential: false,
        peopleMode: 'byUnit',
        units: 10,
        personsPerUnit: 4,
        rate: 100,
      });
    });
    expect(value(result, 'c1', 'G11')).toBe(40);
    expect(value(result, 'c1', 'G6')).toBe(596);
    // Khối kỹ thuật bắt đầu muộn hơn một hàng, J15 chuyển xuống hàng 16.
    expect(value(result, 'c1', 'J16')).toBeCloseTo(177.2827);
  });

  it('thêm hoặc bớt khu vực C.1: các sheet khác vẫn trỏ đúng ô', () => {
    const variants: [string, (p: ProjectInput) => void, number, number][] = [
      // [tên, thay đổi, hàng khu căn hộ, hàng "trung bình ngày"]
      ['dự án mẫu', () => {}, 7, 15],
      ['một khu căn hộ, không có kỹ thuật', (p) => void (p.water.areas = [p.water.areas[0]]), 7, 10],
      ['khu mới đứng trước khu căn hộ', (p) => void p.water.areas.unshift({ ...p.water.areas[1], id: 'truoc' }), 8, 16],
    ];
    for (const [name, change, home, average] of variants) {
      const result = run(change);
      expect(result.issues, name).toEqual([]);
      const hourly = average + 3;
      const dayMax = average + 8;
      expect(cell(result, 'c2', 'E5').excel, name).toBe(`'C.1 Water'!J${average}`);
      expect(cell(result, 'c3', 'E7').excel, name).toBe(`'C.1 Water'!J${dayMax}`);
      expect(cell(result, 'c3', 'E14').excel, name).toBe(`'C.1 Water'!J${hourly}`);
      expect(cell(result, 'c7', 'D5').excel, name).toBe(`'C.1 Water'!K${dayMax}`);
      expect(cell(result, 'c8', 'D6').excel, name).toBe(`'C.1 Water'!G${home}*0.4`);
      expect(cell(result, 'c4', 'N7').excel, name).toContain(`'C.1 Water'!$H$${home}=`);
      expect(value(result, 'c3', 'E7'), name).toBe(value(result, 'c1', `J${dayMax}`));
    }
  });

  it('hai bơm chuyển chạy đồng thời chia lưu lượng', () => {
    const result = run((p) => {
      p.pump.transfer.running = 2;
    });
    expect(cell(result, 'c3', 'E19')).toMatchObject({ value: 16, excel: 'ROUNDUP(E14/E18,0)', substitution: 'Làm tròn lên của 30,1417 / 2 = 16' });
    expect(value(result, 'c3', 'E43')).toBe(90);
    expect(value(result, 'c3', 'F43')).toBe('Đáp ứng');
  });

  it('bể mái nhập ở C.3, C.2 đổi theo', () => {
    const result = run((p) => {
      p.tank.pumpStarts = 2;
      p.tank.roofFactor = 1.3;
      p.tank.roofTankCount = 2;
    });
    expectCells(result, 'c3', { E6: 148.6765566, E11: 74.3382783, E12: 80 });
    expectCells(result, 'c2', { E18: 148.6765566, E23: 2, E24: 80, F24: 'Bể mái lắp ghép 80m3' });

    const manual = run((p) => {
      p.tank.roofTankOverride = 75;
    });
    expect(cell(manual, 'c3', 'E12')).toMatchObject({ value: 75, role: 'override' });
    expect(value(manual, 'c2', 'E24')).toBe(75);
  });
});
