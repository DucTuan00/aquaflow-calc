import { describe, expect, it } from 'vitest';
import { createSampleProject } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import { type FixedSheetId, SHEET_SECTIONS } from './sheetSections';

describe('bố cục các trang C.2, C.3, C.7, C.8', () => {
  it('hiển thị đủ mọi ô của bảng tính, kể cả khi đổi cách nhập đường kính trong', () => {
    const projects = [createSampleProject(), createSampleProject()];
    const { pump } = projects[1];
    for (const segment of [pump.transfer.discharge, pump.transfer.suction, pump.booster.discharge, pump.booster.suction]) {
      segment.insideMode = segment.insideMode === 'wall' ? 'direct' : 'wall';
      Object.assign(segment, { inside: 50, outside: 60, wall: 3 });
    }
    for (const project of projects) {
      const { sheets } = calculateProject(project);
      for (const id of Object.keys(SHEET_SECTIONS) as FixedSheetId[]) {
        const listed = new Set(SHEET_SECTIONS[id].flatMap(([, cells]) => cells));
        const missing = sheets[id].rows.map((row) => row.cell).filter((cell) => !listed.has(cell));
        expect(missing, id).toEqual([]);
      }
    }
  });
});
