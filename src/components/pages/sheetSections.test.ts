import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import { type FixedSheetId, SHEET_SECTIONS } from './sheetSections';

describe('bố cục các trang C.2, C.3, C.7, C.8', () => {
  it('hiển thị đủ mọi ô của bảng tính', () => {
    const { sheets } = calculateProject(createSampleProject());
    for (const id of Object.keys(SHEET_SECTIONS) as FixedSheetId[]) {
      const listed = new Set(SHEET_SECTIONS[id].flatMap(([, cells]) => cells));
      const missing = sheets[id].rows.map((row) => row.cell).filter((cell) => !listed.has(cell));
      expect(missing, id).toEqual([]);
    }
  });
});
