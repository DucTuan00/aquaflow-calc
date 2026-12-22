import type { Workbook, Worksheet } from 'exceljs';
import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject } from '../constants/defaults';
import { calculateProject } from '../engine/calculations';
import { SHEET_NAMES } from '../engine/rows';
import { extendedProject } from '../engine/testProjects';
import type { CalcRow, ProjectInput, SheetId } from '../types/waterSystem';
import { LAYOUTS } from './excel/layouts';
import { buildWorkbook, excelFileName, SCHEMATIC_SHEET } from './excelExport';

/** Xuất rồi đọc lại file, như người dùng mở file tải về. */
async function exported(input: ProjectInput) {
  const calculation = calculateProject(input);
  const buffer = await (await buildWorkbook(input, calculation, { now: new Date(2026, 11, 22, 9, 30) })).xlsx.writeBuffer();
  const module = await import('exceljs');
  const workbook = new (module.default ?? module).Workbook();
  await workbook.xlsx.load(buffer);
  return { workbook, calculation };
}

/** Các ô của một bảng tính được ghi ra file (gồm cột sức tải C.5). */
const written = (rows: CalcRow[]) => rows.filter((row) => row.cell && (!row.auxiliary || (row.sheet === 'c5' && row.cell.startsWith('L'))));

const formulaCells = (sheet: Worksheet) => {
  const cells: { address: string; formula: string; result: unknown }[] = [];
  sheet.eachRow((row) =>
    row.eachCell((cell) => {
      if (cell.formula && !(cell.isMerged && cell.master.address !== cell.address)) {
        cells.push({ address: cell.address, formula: cell.formula, result: cell.result });
      }
    }),
  );
  return cells;
};

const SHEETS = ['Tổng hợp', ...Object.values(SHEET_NAMES), 'C.0 Database', SCHEMATIC_SHEET];

function checkAgainstEngine(workbook: Workbook, calculation: ReturnType<typeof calculateProject>) {
  for (const [id, result] of Object.entries(calculation.sheets) as [SheetId, (typeof calculation.sheets)[SheetId]][]) {
    const sheet = workbook.getWorksheet(SHEET_NAMES[id])!;
    for (const row of written(result.rows)) {
      const cell = sheet.getCell(row.cell);
      const where = `${SHEET_NAMES[id]}!${row.cell}`;
      // Sức tải C.5 chưa tra được vẫn là công thức sống theo đường kính.
      if (id === 'c5' && row.cell.startsWith('L') && row.value === null && row.reason) {
        expect(cell.formula, where).toContain('MATCH');
        expect(cell.result, where).toBe('Cần kiểm tra dữ liệu');
      } else if (row.value === null) {
        expect(cell.formula, where).toBeUndefined();
        expect(cell.value ?? null, where).toBe(row.reason ? 'Cần kiểm tra dữ liệu' : null);
      } else if (row.excel) {
        expect(cell.formula, where).toBe(row.excel);
        // exceljs bỏ kết quả bằng 0 khỏi value nhưng vẫn giữ trong result.
        expect(cell.result ?? 0, where).toEqual(row.value);
      } else if (!(row.value === 0 && row.path?.includes('.extra.'))) {
        expect(cell.value, where).toEqual(row.value);
      }
    }
  }
}

describe('xuất Excel', () => {
  it('có đủ sheet và mọi ô công thức khớp kết quả của engine (dự án mẫu)', async () => {
    const { workbook, calculation } = await exported(createSampleProject());
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(SHEETS);
    checkAgainstEngine(workbook, calculation);
  });

  it('khớp engine khi thêm khu vực, tuyến, trục thoát, khu vực mưa và nhập tay', async () => {
    const input = extendedProject();
    const { workbook, calculation } = await exported(input);
    expect(calculation.issues).toEqual([]);
    checkAgainstEngine(workbook, calculation);
    // Thiết bị mưa ngoài bố cục gốc nằm ở các cột liền nhau từ T.
    const storm = workbook.getWorksheet(SHEET_NAMES.c6)!;
    expect(calculation.parts.storm.layout.extra.length).toBeGreaterThan(0);
    for (const { column } of calculation.parts.storm.layout.extra) expect(storm.getCell(`${column}4`).value).toBeTruthy();
  });

  it('không công thức nào tham chiếu ô tham số chỉ có trên website', async () => {
    const { workbook, calculation } = await exported(extendedProject());
    const hidden = new Set(
      Object.values(calculation.sheets).flatMap((result) =>
        result.rows.filter((row) => row.auxiliary && !written([row]).length).map((row) => `${result.name}!${row.cell}`),
      ),
    );
    for (const sheet of workbook.worksheets) {
      for (const { address, formula } of formulaCells(sheet)) {
        const references = formula.matchAll(/(?:'([^']+)'!)?\$?\b([A-Z]{1,3})\$?(\d+)\b(?![\w(])/g);
        for (const [, other, column, row] of references) {
          expect(hidden.has(`${other ?? sheet.name}!${column}${row}`), `${sheet.name}!${address}: ${formula}`).toBe(false);
        }
      }
    }
  });

  it('không để lại số liệu cố định của workbook gốc ở các ô giá trị', () => {
    const { sheets } = calculateProject(createSampleProject());
    for (const id of ['c2', 'c3', 'c7', 'c8'] as SheetId[]) {
      const cells = new Set(sheets[id].rows.map((row) => row.cell));
      const stale = Object.entries(LAYOUTS[id].cells)
        .filter(([address, value]) => typeof value === 'number' && !address.startsWith('A') && !cells.has(address))
        .map(([address]) => address);
      expect(stale, id).toEqual([]);
    }
  });

  it('sức tải C.5 tra theo đường kính của chính hàng đó, không cố định cỡ bảng', async () => {
    const { workbook } = await exported(createSampleProject());
    const drainage = workbook.getWorksheet(SHEET_NAMES.c5)!;
    expect(drainage.getCell('L7').formula).toContain("MATCH(I7,'C.0 Database'!$CF$10:$CP$10,0)");
    expect(drainage.getCell('L7').formula).not.toContain('HLOOKUP');
    expect(drainage.getCell('M7').formula).toContain('IF(AND(L7>=F7,I7>=110)');
    expect(drainage.getCell('M17').formula).toContain('IF(AND(L17>=F17,I17>=90)');
    // Ống ngang chỉ xét sức tải.
    expect(drainage.getCell('M43').formula).toContain('IF(L43>=F43,');
    const database = workbook.getWorksheet('C.0 Database')!;
    expect(database.getCell('CE10').value).toContain('uPVC');
    expect(database.getCell('CK5').value).toBe(100);
    expect(database.getCell('CK10').value).toBe(110);
  });

  it('mọi ô số thiết bị của tuyến ghép C.4 là công thức, kể cả khi bằng 0', async () => {
    const input = createSampleProject();
    const { workbook, calculation } = await exported(input);
    const composite = new Set(input.cold.routes.filter((route) => route.components.length > 0).map((route) => route.id));
    const sheet = workbook.getWorksheet(SHEET_NAMES.c4)!;
    const lines = calculation.sheets.c4.lines.filter((line) => line.id !== null && composite.has(line.id));
    expect(lines.length).toBe(composite.size);
    for (const line of lines) {
      for (const column of ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K']) {
        expect(sheet.getCell(`${column}${line.row}`).formula, `${column}${line.row}`).toBeTruthy();
      }
    }
  });

  it('chuỗi bắt đầu bằng "=" vẫn là chuỗi', async () => {
    const input = createSampleProject();
    input.info.projectName = '=1+1';
    input.water.areas[0].name = '=SUM(A1:A2)';
    const { workbook } = await exported(input);
    const name = workbook.getWorksheet('Tổng hợp')!.getCell('B3');
    expect(name.value).toBe('=1+1');
    expect(name.formula).toBeUndefined();
    const area = workbook.getWorksheet(SHEET_NAMES.c1)!.getCell('B7');
    expect(area.value).toBe('=SUM(A1:A2)');
    expect(area.formula).toBeUndefined();
  });

  it('dự án trống vẫn xuất được và ghi "Cần kiểm tra dữ liệu" thay cho số', async () => {
    const { workbook, calculation } = await exported(createEmptyProject());
    checkAgainstEngine(workbook, calculation);
    expect(workbook.getWorksheet(SHEET_NAMES.c2)!.getCell('E12').value).toBe('Cần kiểm tra dữ liệu');
  });

  it('C.2 ẩn hàng bể mái cũ, bể mái lấy từ C.3; chữ đã sửa theo phản hồi', async () => {
    const { workbook } = await exported(createSampleProject());
    const tank = workbook.getWorksheet(SHEET_NAMES.c2)!;
    for (const row of [19, 20, 21, 22]) {
      expect(tank.getRow(row).hidden, `hàng ${row}`).toBe(true);
      for (let column = 1; column <= 6; column += 1) expect(tank.getRow(row).getCell(column).value ?? null).toBeNull();
    }
    expect(tank.getCell('C18').value).toBe('Wbc=Kx(Q/n)');
    expect(tank.getCell('E18').formula).toBe("'C.3 Pump'!E6");
    expect(tank.getCell('E23').formula).toBe("'C.3 Pump'!E10");
    expect(tank.getCell('E24').formula).toBe("'C.3 Pump'!E12");
    for (let row = 40; row <= 46; row += 1) expect(tank.getCell(`B${row}`).value ?? null).toBeNull();
    const pump = workbook.getWorksheet(SHEET_NAMES.c3)!;
    expect([pump.getCell('D6').value, pump.getCell('D75').value]).toEqual(['m³', 'm3']);
    expect(workbook.getWorksheet(SHEET_NAMES.c5)!.getCell('A2').value).toContain('APPENDIX C.5');
    expect(workbook.getWorksheet(SHEET_NAMES.c8)!.getCell('A2').value).toBe('APPENDIX C.8: GREASE TANK');
  });

  it('đặt tên file theo tên dự án và thời điểm xuất', () => {
    expect(excelFileName('Khu A/B: "1"', new Date(2026, 0, 5, 8, 7))).toBe('Cap thoat nuoc - Khu A B 1 - 20260105-0807.xlsx');
  });
});
