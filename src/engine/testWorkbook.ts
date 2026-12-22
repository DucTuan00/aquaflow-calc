// Đọc workbook tham chiếu cục bộ cho test. Thư mục này không nằm trong git, nên test phải bỏ qua
// khi không có file.
import ExcelJS from 'exceljs';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLES_DIR = fileURLToPath(new URL('../../_references/excel-samples/', import.meta.url));

export const WORKBOOK_PATH: string | null = (() => {
  if (!existsSync(SAMPLES_DIR)) return null;
  const files = readdirSync(SAMPLES_DIR).filter((name) => name.endsWith('.xlsx') && !name.startsWith('~$'));
  // Bản khách đã sửa (đuôi "_Fixed") là chuẩn đối chiếu; không có thì dùng file còn lại.
  const file = files.find((name) => /_fixed\.xlsx$/i.test(name)) ?? files[0];
  return file ? join(SAMPLES_DIR, file) : null;
})();

export async function readWorkbook(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(WORKBOOK_PATH!);
  return workbook;
}

/** Giá trị đã tính của một ô (kết quả nếu là ô công thức). */
export function cellValue(sheet: ExcelJS.Worksheet, address: string): unknown {
  const cell = sheet.getCell(address);
  return cell.formula ? cell.result : cell.value;
}
