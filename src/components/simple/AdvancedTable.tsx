// Bảng hiệu chỉnh chuyên sâu của các bảng tính bố cục cố định (C.2, C.3, C.7, C.8).
import { useProject } from '../../state/ProjectContext';
import { FieldTable } from '../input-panel/FieldTable';
import { type FixedSheetId, SHEET_SECTIONS } from '../pages/sheetSections';
import { advancedRows } from '../pages/simpleView';

export function AdvancedTable({ sheet }: { sheet: FixedSheetId }) {
  const { calculation } = useProject();
  const hidden = new Set(advancedRows(calculation, sheet));
  const sections = SHEET_SECTIONS[sheet].map(([title, cells]) => ({
    title,
    rows: cells.flatMap((cell) => calculation.sheets[sheet].rows.filter((row) => row.cell === cell && hidden.has(row))),
  }));
  return <FieldTable sections={sections} />;
}
