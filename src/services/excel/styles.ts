// Kiểu ô dùng chung của file xuất: quy ước màu, viền, định dạng số, trang in.
import type { Cell, Worksheet } from 'exceljs';
import { CELL_KINDS, type CellKind } from '../../components/result-panel/rowStyle';

export const NEEDS_CHECK = 'Cần kiểm tra dữ liệu';

const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`;
const solid = (color: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: color } });

export const HEADER_FILL = solid('FFECEFF3');
export const FAIL_FONT = { bold: true, color: { argb: 'FFCF1322' } };

const THIN = { style: 'thin' as const, color: { argb: 'FFB4BCC6' } };

export function border(cell: Cell) {
  cell.border = { top: THIN, left: THIN, bottom: THIN, right: THIN };
}

export function fillKind(cell: Cell, kind: CellKind) {
  cell.fill = solid(argb(CELL_KINDS[kind].color));
}

export function header(cell: Cell) {
  cell.fill = HEADER_FILL;
  cell.font = { bold: true };
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  border(cell);
}

export function numberFormat(digits: number): string {
  if (digits <= 0) return '#,##0';
  return `#,##0.${'0'.repeat(Math.min(digits, 5))}`;
}

export function setupPage(sheet: Worksheet) {
  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };
}

const columnNumber = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

const displayText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    const result = (value as { result?: unknown }).result;
    return result === undefined ? '' : String(result);
  }
  return String(value);
};

/** Số dòng của một đoạn chữ khi xuống hàng theo từ, mỗi dòng tối đa `perLine` ký tự. */
function wrappedLines(text: string, perLine: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    if (used > 0 && used + 1 + word.length <= perLine) {
      used += 1 + word.length;
      continue;
    }
    if (used > 0) lines += 1;
    lines += Math.max(0, Math.ceil(word.length / perLine) - 1);
    used = word.length % perLine || Math.min(word.length, perLine);
  }
  return lines;
}

/** Đặt chiều cao hàng theo số dòng chữ sau khi xuống hàng (Excel không tự làm việc này khi mở file). */
export function fitRows(sheet: Worksheet) {
  const spans = new Map<string, { columns: [number, number]; rows: number }>();
  for (const range of sheet.model.merges ?? []) {
    const [, c1, r1, c2, r2] = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(range)!;
    spans.set(`${c1}${r1}`, { columns: [columnNumber(c1), columnNumber(c2)], rows: Number(r2) - Number(r1) + 1 });
  }
  const heights = new Map<number, number>();
  sheet.eachRow((row, number) => {
    row.eachCell((cell, column) => {
      if (cell.isMerged && cell.master.address !== cell.address) return;
      const span = spans.get(cell.address);
      const [first, last] = span?.columns ?? [column, column];
      let width = 0;
      for (let i = first; i <= last; i += 1) width += sheet.getColumn(i).hidden ? 0 : (sheet.getColumn(i).width ?? 9);
      const perLine = Math.max(1, Math.floor(width * 1.1));
      const lines = displayText(cell.value)
        .split('\n')
        .reduce((sum, part) => sum + wrappedLines(part, perLine), 0);
      const rows = span?.rows ?? 1;
      const height = Math.ceil((lines * 14 + 3) / rows);
      for (let i = 0; i < rows; i += 1) heights.set(number + i, Math.max(heights.get(number + i) ?? 17, height));
    });
  });
  for (const [number, height] of heights) sheet.getRow(number).height = height;
}
