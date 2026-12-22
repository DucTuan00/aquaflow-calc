import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_INPUT, SAMPLE_INPUT } from '../constants/defaults';
import { buildResultRows, calculateWaterSystem } from '../engine/calculations';
import { LOOKUP_TOLERANCE } from '../engine/lookupTables';
import type { WaterSystemInput } from '../types/waterSystem';
import {
  buildFileName,
  buildWorkbook,
  loadTemplateWorkbook,
  SHEET_NAMES,
  TEMPLATE_PATH,
} from './excelExport';

/** Ảnh PNG 1×1 hợp lệ. */
const PNG = {
  dataUrl:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  width: 1220,
  height: 900,
};
const FIRST_ROW = 6;

async function roundTrip(workbook: ExcelJS.Workbook) {
  const loaded = new ExcelJS.Workbook();
  await loaded.xlsx.load(await workbook.xlsx.writeBuffer());
  return loaded;
}

function expectCalcSheet(workbook: ExcelJS.Workbook, input: WaterSystemInput) {
  const sheet = workbook.getWorksheet(SHEET_NAMES.calc)!;
  const rows = buildResultRows(calculateWaterSystem(input));
  rows.forEach((row, index) => {
    const cell = sheet.getCell(FIRST_ROW + index, 5);
    expect(cell.type, row.key).toBe(ExcelJS.ValueType.Formula);
    expect(cell.formula, row.key).toBeTruthy();
    // Kết quả 0 bị exceljs bỏ khỏi cell.value nhưng vẫn có ở cell.result.
    expect(cell.result, row.key).toBeCloseTo(row.value, 9);
    expect(sheet.getCell(FIRST_ROW + index, 2).value).toBe(row.label);
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('buildWorkbook', () => {
  it('có đủ 4 sheet, công thức thật kèm result khớp engine sau khi ghi và đọc lại', async () => {
    for (const input of [DEFAULT_INPUT, SAMPLE_INPUT]) {
      const workbook = await buildWorkbook(input, calculateWaterSystem(input), PNG);
      const loaded = await roundTrip(workbook);
      expect(loaded.worksheets.map((sheet) => sheet.name)).toEqual(Object.values(SHEET_NAMES));
      expectCalcSheet(loaded, input);
      expect(loaded.getWorksheet(SHEET_NAMES.drawing)!.getImages()).toHaveLength(1);
    }
  });

  it('không chèn ảnh khi không truyền PNG', async () => {
    const workbook = await buildWorkbook(DEFAULT_INPUT, calculateWaterSystem(DEFAULT_INPUT));
    expect(workbook.getWorksheet(SHEET_NAMES.drawing)!.getImages()).toHaveLength(0);
  });

  it('công thức tra DN tham chiếu ô dung sai trong khối giả định', async () => {
    const workbook = await buildWorkbook(SAMPLE_INPUT, calculateWaterSystem(SAMPLE_INPUT));
    const inputs = workbook.getWorksheet(SHEET_NAMES.input)!;
    let toleranceAddress = '';
    inputs.eachRow((row) => {
      if (row.getCell(2).value === LOOKUP_TOLERANCE) {
        toleranceAddress = `${SHEET_NAMES.input}!$B$${row.number}`;
      }
    });
    expect(toleranceAddress).not.toBe('');

    const calc = workbook.getWorksheet(SHEET_NAMES.calc)!;
    const lookups = buildResultRows(calculateWaterSystem(SAMPLE_INPUT))
      .map((_, index) => calc.getCell(FIRST_ROW + index, 5).formula)
      .filter((formula) => formula.startsWith('INDEX('));
    expect(lookups).toHaveLength(3);
    lookups.forEach((formula) => expect(formula).toContain(`-${toleranceAddress}))`));
  });

  it('giữ tên dự án bắt đầu bằng "=" ở dạng chuỗi', async () => {
    const input = { ...DEFAULT_INPUT, projectName: '=1+1' };
    const loaded = await roundTrip(await buildWorkbook(input, calculateWaterSystem(input)));
    const cell = loaded.getWorksheet(SHEET_NAMES.input)!.getCell('B4');
    expect(cell.type).not.toBe(ExcelJS.ValueType.Formula);
    expect(cell.value).toBe('=1+1');
  });

  it('đổ dữ liệu vào workbook nạp từ file mẫu (đường USE_TEMPLATE)', async () => {
    const bytes = readFileSync(new URL(`../../public/${TEMPLATE_PATH}`, import.meta.url));
    const fetchMock = vi.fn(async (_url: string) => new Response(new Uint8Array(bytes)));
    vi.stubGlobal('fetch', fetchMock);

    const template = await loadTemplateWorkbook();
    expect(fetchMock).toHaveBeenCalledWith(`/${TEMPLATE_PATH}`);
    const result = calculateWaterSystem(SAMPLE_INPUT);
    const workbook = await buildWorkbook(SAMPLE_INPUT, result, PNG, { workbook: template });
    expect(workbook).toBe(template);

    const loaded = await roundTrip(workbook);
    expect(loaded.worksheets.map((sheet) => sheet.name)).toEqual(Object.values(SHEET_NAMES));
    expect(loaded.getWorksheet(SHEET_NAMES.input)!.getCell('B4').value).toBe(SAMPLE_INPUT.projectName);
    expectCalcSheet(loaded, SAMPLE_INPUT);
    expect(loaded.getWorksheet(SHEET_NAMES.drawing)!.getImages()).toHaveLength(1);
  });
});

describe('buildFileName', () => {
  it('bỏ dấu tiếng Việt và thêm ngày', () => {
    const date = new Date(2026, 0, 5);
    expect(buildFileName(SAMPLE_INPUT.projectName, date)).toBe(
      'chung-cu-an-phu-riverside-demo_2026-01-05.xlsx',
    );
    expect(buildFileName('Đường số 1', date)).toBe('duong-so-1_2026-01-05.xlsx');
    expect(buildFileName('=///', date)).toBe('cong-trinh_2026-01-05.xlsx');
  });
});
