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
    // Ống ngang thoát xí (hàng 43) cũng phải đạt D110.
    expect(drainage.getCell('M43').formula).toContain('IF(AND(L43>=F43,I43>=110)');
    const database = workbook.getWorksheet('C.0 Database')!;
    expect(database.getCell('CE10').value).toContain('uPVC');
    expect(database.getCell('CK5').value).toBe(100);
    expect(database.getCell('CK10').value).toBe(110);
  });

  /** Chiều cao phần in được của khổ dọc, lề trên dưới 0,3 inch, tính bằng pt. */
  const PRINTABLE_HEIGHT: Record<number, number> = { 9: 841.89 - 43.2, 8: 1190.55 - 43.2 };

  it.each([
    ['vừa A4', { width: 1000, height: 950 }, 9],
    ['cao quá thì dùng A3', { width: 1000, height: 1700 }, 8],
    ['rộng quá thì dùng A3', { width: 1250, height: 900 }, 8],
    ['cao kịch khung A4', { width: 700, height: 1000 }, 9],
    ['cao kịch khung A3', { width: 1000, height: 3000 }, 8],
  ])('SoDoNguyenLy: hai sơ đồ %s', async (_, size, paperSize) => {
    const input = createSampleProject();
    const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWfM0QAAAABJRU5ErkJggg==';
    const schematic = [{ dataUrl, width: 920, height: 844 }, { dataUrl, ...size }];
    const workbook = await buildWorkbook(input, calculateProject(input), { schematic });
    const sheet = workbook.getWorksheet(SCHEMATIC_SHEET)!;
    expect(sheet.pageSetup.paperSize).toBe(paperSize);
    const images = sheet.getImages().map((image) => image.range as unknown as { tl: { nativeRow: number }; ext: { height: number } });
    images.forEach(({ tl, ext }, index) => {
      const rows = (index + 1 < images.length ? images[index + 1].tl.nativeRow : sheet.rowCount) - tl.nativeRow;
      // Đủ hàng cho ảnh kể cả khi hàng in thấp hơn 5%, và không nhiều hơn số hàng một trang chứa được.
      expect(rows * 20).toBeGreaterThanOrEqual(ext.height * 1.05);
      expect(rows * 15).toBeLessThanOrEqual(PRINTABLE_HEIGHT[paperSize]);
    });
  });

  it('SoDoNguyenLy chứa hai ảnh xếp dọc, đúng tỉ lệ, ngắt trang in ở giữa', async () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const input = createSampleProject();
    const schematic = [{ dataUrl, width: 1000, height: 950 }, { dataUrl, width: 920, height: 844 }];
    const workbook = await buildWorkbook(input, calculateProject(input), { now: new Date(2026, 11, 22), schematic });
    const sheet = workbook.getWorksheet(SCHEMATIC_SHEET)!;
    const images = sheet.getImages().map((image) => image.range as unknown as { tl: { nativeRow: number }; ext: { width: number; height: number } });
    expect(images).toHaveLength(2);
    images.forEach(({ ext }, index) => {
      expect(ext.width / ext.height).toBeCloseTo(schematic[index].width / schematic[index].height, 5);
      expect(ext.width).toBeLessThanOrEqual(700);
      expect(ext.height).toBeLessThanOrEqual(1000);
    });
    const breaks = (sheet as unknown as { rowBreaks: { id: number }[] }).rowBreaks.map((item) => item.id);
    expect(breaks).toEqual([images[1].tl.nativeRow]);
    // Ảnh đầu kết thúc trước ngắt trang: các hàng được đặt cao đúng 15 pt (20 điểm ảnh).
    expect(images[0].ext.height).toBeLessThanOrEqual(breaks[0] * 20);
    for (let number = 1; number <= breaks[0]; number += 1) expect(sheet.getRow(number).height).toBe(15);
    expect(sheet.pageSetup.fitToPage).toBe(false);
    // Không đặt vùng in cố định: bề rộng cột theo phông của máy, vùng in cứng dễ tràn sang trang trắng.
    expect(sheet.pageSetup.printArea).toBeUndefined();
    expect(sheet.getColumn(1).width).toBe(2);
  });

  it('cột M của ống đứng và ống ngang thoát xí kiểm tra cả cỡ tối thiểu', async () => {
    const { workbook, calculation } = await exported(createSampleProject());
    const drainage = workbook.getWorksheet(SHEET_NAMES.c5)!;
    const verdict = (id: string) => {
      const row = calculation.sheets.c5.lines.find((line) => line.id === id && line.kind === 'total')!.row;
      return { row, formula: drainage.getCell(`M${row}`).formula };
    };
    for (const [id, minimum] of [['xi-ngang', 110], ['xi-dh', 110], ['rua-dh', 90]] as const) {
      const { row, formula } = verdict(id);
      expect(formula, id).toContain(`I${row}>=${minimum}`);
    }
    for (const id of ['rua-ngang', 'giat-ngang', 'bep-ngang', 'thong-hoi']) {
      const { row, formula } = verdict(id);
      expect(formula, id).toContain(`IF(L${row}>=F${row},`);
    }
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
