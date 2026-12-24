// Đối chiếu engine với từng ô công thức của C.1–C.8 trong workbook tham chiếu.
import type ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { createSampleProject } from '../constants/defaults';
import type { CalcRow, ProjectInput, ProjectResult, SheetId } from '../types/waterSystem';
import { calculateProject } from './calculations';
import { SHEET_NAMES } from './rows';
import { cellValue, readWorkbook, WORKBOOK_PATH } from './testWorkbook';

/**
 * Ô công thức không tái lập:
 * - C.2 B5, B6: chép tiêu đề từ C.1, website ghi chữ cố định.
 * - C.2 E20: hàng 19–22 (bể mái tính theo công thức cũ) đã bỏ theo phản hồi của khách, bể mái chỉ tính ở C.3.
 * - C.3 A7–A12: số thứ tự.
 */
const EXCLUDED: Record<SheetId, string[]> = {
  c1: [],
  c2: ['B5', 'B6', 'E20'],
  c3: ['A7', 'A8', 'A9', 'A10', 'A11', 'A12'],
  c4: [],
  c5: [],
  c6: [],
  c7: [],
  c8: [],
};
const SHEETS = Object.keys(EXCLUDED) as SheetId[];
const COLD_ROWS = [7, 8, 9, 11, 12, 14, 16, 17, 18, 19];
const DRAIN_TOTAL_ROWS = [7, 11, 14, 17, 21, 25, 28, 31, 39, 43, 47, 50, 53];

interface FormulaCell {
  sheet: SheetId;
  address: string;
  value: unknown;
}

function formulaCells(workbook: ExcelJS.Workbook): FormulaCell[] {
  return SHEETS.flatMap((sheet) => {
    const found: FormulaCell[] = [];
    workbook.getWorksheet(SHEET_NAMES[sheet])!.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.isMerged && cell.master.address !== cell.address) return;
        if (cell.formula) found.push({ sheet, address: cell.address, value: cell.result });
      });
    });
    return found;
  });
}

function matches(row: CalcRow, expected: unknown): boolean {
  if (typeof expected === 'number') {
    return typeof row.value === 'number' && Math.abs(row.value - expected) <= 1e-9 * Math.abs(expected);
  }
  return row.value === expected;
}

function mismatches(result: ProjectResult, cells: FormulaCell[]) {
  return cells
    .filter((cell) => !EXCLUDED[cell.sheet].includes(cell.address))
    .flatMap((cell) => {
      const row = result.sheets[cell.sheet].rows.find((item) => item.cell === cell.address);
      if (row && matches(row, cell.value)) return [];
      return [{ cell: `${cell.sheet}!${cell.address}`, excel: cell.value, engine: row ? row.value : 'thiếu dòng' }];
    });
}

describe.skipIf(!WORKBOOK_PATH)('đối chiếu workbook', () => {
  let workbook: ExcelJS.Workbook;
  let cells: FormulaCell[];

  beforeAll(async () => {
    workbook = await readWorkbook();
    cells = formulaCells(workbook);
  }, 60_000);

  /** Khôi phục thiết bị thoát mưa theo bố cục workbook gốc để đối chiếu công thức. */
  function withWorkbookStorm(project: ProjectInput): ProjectInput {
    project.storm.areas[0].devices = [{ type: 'stack', dn: 110, slope: 1 }, { type: 'funnel', dn: 150, slope: 1 }];
    project.storm.areas[1].devices = [{ type: 'funnel', dn: 100, slope: 1 }, { type: 'stack', dn: 110, slope: 1 }];
    project.storm.areas[2].devices = [{ type: 'funnel', dn: 65, slope: 1 }, { type: 'stack', dn: 75, slope: 1 }];
    project.storm.areas[3].devices = [{ type: 'stack', dn: 110, slope: 1 }];
    project.storm.areas[4].devices = [{ type: 'funnel', dn: 50, slope: 1 }, { type: 'stack', dn: 60, slope: 1 }];
    project.storm.roofTotalDevices = [
      { type: 'funnel', dn: 100, slope: 1 },
      { type: 'stack', dn: 110, slope: 1 },
      { type: 'funnel', dn: 150, slope: 1 },
      { type: 'horizontal', dn: 150, slope: 1 },
      { type: 'horizontal', dn: 200, slope: 1 },
      { type: 'horizontal', dn: 250, slope: 1 },
    ];
    return project;
  }

  /** Dự án mẫu với các cỡ ống đúng như workbook đã chọn tay. */
  function projectWithChosenSizes(): ProjectInput {
    const project = withWorkbookStorm(createSampleProject());
    const cold = workbook.getWorksheet(SHEET_NAMES.c4)!;
    const drainage = workbook.getWorksheet(SHEET_NAMES.c5)!;
    project.cold.routes.forEach((route, i) => {
      route.sizeOverride = cellValue(cold, `T${COLD_ROWS[i]}`) as number;
    });
    project.cold.total.sizeOverride = cellValue(cold, 'T20') as number;
    project.drainage.groups.forEach((group, i) => {
      group.sizeOverride = cellValue(drainage, `I${DRAIN_TOTAL_ROWS[i]}`) as number;
    });
    return project;
  }

  it('mọi ô công thức đều khớp, trừ danh sách ngoại lệ', () => {
    const result = calculateProject(projectWithChosenSizes());
    expect(result.issues).toEqual([]);
    expect(mismatches(result, cells)).toEqual([]);

    // Ngoại lệ phải là ô công thức có thật, để danh sách không che khuất ô khác.
    for (const sheet of SHEETS) {
      for (const address of EXCLUDED[sheet]) {
        expect(cells.some((c) => c.sheet === sheet && c.address === address), `${sheet}!${address}`).toBe(true);
      }
    }
    expect(cells.length).toBeGreaterThan(300);
  });

  it('chế độ tự chọn cỡ ống chỉ khác workbook ở hai chỗ', () => {
    const sample = withWorkbookStorm(createSampleProject());
    const different = mismatches(calculateProject(sample), cells).map((item) => item.cell);
    expect(different.sort()).toEqual(
      ['c4!Q19', 'c4!R19', 'c4!V19', 'c5!K28'].sort(),
    );
    // Ô cỡ ống (T, I) là giá trị nhập tay trong workbook nên so riêng.
    const result = calculateProject(sample);
    const sizeDifferences = [
      ...[...COLD_ROWS, 20].map((row) => ['c4', `T${row}`] as const),
      ...DRAIN_TOTAL_ROWS.map((row) => ['c5', `I${row}`] as const),
    ].flatMap(([sheet, address]) => {
      const excel = cellValue(workbook.getWorksheet(SHEET_NAMES[sheet])!, address);
      const engine = result.sheets[sheet].rows.find((row) => row.cell === address)!.value;
      return excel === engine ? [] : [`${sheet}!${address}: ${excel} -> ${engine}`];
    });
    expect(sizeDifferences).toEqual(['c4!T19: 50 -> 40', 'c5!I28: 160 -> 140']);
  });
});
