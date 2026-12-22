// Chia mọi ô tính của một mục thành nhóm để trình bày trong "Xem chi tiết phép tính".
import type { CalcRow, SheetResult } from '../../types/waterSystem';
import { type FixedSheetId, SHEET_SECTIONS } from '../pages/sheetSections';

export interface DetailGroup {
  title: string;
  rows: CalcRow[];
}

/** Bảng bố cục cố định chia theo SHEET_SECTIONS; bảng theo hàng chia theo khu vực, tuyến, trục. */
export function detailGroups(sheet: SheetResult): DetailGroup[] {
  const groups: DetailGroup[] = [];
  const fixed = SHEET_SECTIONS[sheet.id as FixedSheetId];
  if (fixed) {
    const byCell = new Map(sheet.rows.map((row) => [row.cell, row]));
    for (const [title, cells] of fixed) {
      const rows = cells.flatMap((cell) => byCell.get(cell) ?? []);
      groups.push({ title, rows });
    }
  } else {
    const byKey = new Map<string, DetailGroup>();
    for (const line of sheet.lines) {
      // C.1 gom các hàng lưu lượng cuối bảng; các mục khác gom theo khu vực/tuyến/trục của hàng.
      const summary = sheet.id === 'c1' && line.kind === 'total';
      const key = summary ? 'summary' : (line.id ?? `row-${line.row}`);
      let group = byKey.get(key);
      if (!group) {
        const title = summary ? 'Lưu lượng và hệ số tổng hợp' : line.kind === 'section' && !line.id ? `Tổng – ${line.title}` : line.title;
        group = { title, rows: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.rows.push(...Object.values(line.cells));
    }
  }
  const listed = new Set(groups.flatMap((group) => group.rows));
  groups.push({ title: 'Khác', rows: sheet.rows.filter((row) => !listed.has(row)) });
  return groups.filter((group) => group.rows.length > 0);
}
