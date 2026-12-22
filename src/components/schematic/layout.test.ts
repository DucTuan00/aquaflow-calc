import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject, newDrainGroup, newRoute } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import type { ProjectInput } from '../../types/waterSystem';
import { textBox, type Box, type Drawing, type Point, type TextShape } from './canvas';
import { buildDrawing } from './layout';
import { buildSchematicData, missingFloorFields } from './schematicData';

/** Dự án mẫu với số tầng và số trục đứng tùy chọn; trục đầu là tăng áp, các trục sau tự chảy. */
function project(floors: number, basements: number, risers: number): ProjectInput {
  const input = createSampleProject();
  Object.assign(input.info, { floors, basements });
  input.cold.routes = input.cold.routes.filter((route) => route.type === 'branch' || route.type === 'riser');
  const zone = Math.max(1, Math.floor(floors / risers));
  for (let i = 0; i < risers; i += 1) {
    const to = Math.max(1, floors - i * zone);
    input.cold.routes.push({
      ...newRoute(i === 0 ? 'boosted' : 'gravity'),
      id: `r${i}`,
      name: `Trục đứng cấp nước khu dịch vụ số ${i + 1} (phân vùng ${i + 1})`,
      floorFrom: i === risers - 1 && basements > 0 ? -basements : Math.max(1, to - zone + 1),
      floorTo: to,
      components: [{ routeId: 'tang-dh', factor: 3 }],
    });
  }
  return input;
}

const drawingOf = (input: ProjectInput) => buildDrawing(buildSchematicData(input, calculateProject(input)));
const textsOf = (drawing: Drawing) => drawing.shapes.filter((shape): shape is TextShape => shape.kind === 'text');

const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const shrink = (box: Box): Box => ({ x0: box.x0 + 0.5, y0: box.y0 + 0.5, x1: box.x1 - 0.5, y1: box.y1 - 0.5 });

/** Đoạn thẳng có đi qua hình chữ nhật không (cắt theo Liang–Barsky). */
function crosses([ax, ay]: Point, [bx, by]: Point, box: Box): boolean {
  let start = 0;
  let end = 1;
  for (const [p, q] of [
    [ax - bx, ax - box.x0],
    [bx - ax, box.x1 - ax],
    [ay - by, ay - box.y0],
    [by - ay, box.y1 - ay],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) start = Math.max(start, q / p);
    else end = Math.min(end, q / p);
  }
  return start <= end;
}

function layoutProblems(drawing: Drawing): string[] {
  const problems: string[] = [];
  const texts = textsOf(drawing).map((shape) => ({ shape, box: shrink(textBox(shape)) }));
  const frame = { x0: 0, y0: 0, x1: drawing.width, y1: drawing.height };
  const inside = (box: Box, outer: Box) => box.x0 >= outer.x0 && box.y0 >= outer.y0 && box.x1 <= outer.x1 && box.y1 <= outer.y1;

  texts.forEach(({ shape, box }, i) => {
    if (!inside(box, frame)) problems.push(`tràn khung: ${shape.text}`);
    for (const other of texts.slice(i + 1)) if (overlaps(box, other.box)) problems.push(`đè chữ: ${shape.text} / ${other.shape.text}`);
  });

  for (const item of drawing.shapes) {
    if (item.kind === 'line') {
      for (const [x, y] of item.points) {
        if (x < 0 || y < 0 || x > drawing.width || y > drawing.height) problems.push(`nét ngoài khung: ${x},${y}`);
      }
      if (!item.pipe) continue;
      item.points.slice(1).forEach((point, i) => {
        for (const { shape, box } of texts) if (crosses(item.points[i], point, box)) problems.push(`ống đè chữ: ${shape.text}`);
      });
    }
    if (item.kind === 'rect') {
      const outer = { x0: item.x, y0: item.y, x1: item.x + item.w, y1: item.y + item.h };
      if (!inside(outer, frame)) problems.push(`hộp ngoài khung: ${item.x},${item.y}`);
      // Chữ viết trong hộp phải nằm trọn trong hộp đó.
      for (const { shape, box } of texts) if (overlaps(box, outer) && !inside(box, outer)) problems.push(`chữ tràn hộp: ${shape.text}`);
    }
  }
  return [...new Set(problems)];
}

const cases = [3, 21, 30].flatMap((floors) => [0, 3].flatMap((basements) => [1, 5, 8].map((risers) => [floors, basements, risers] as const)));

describe('bố cục sơ đồ', () => {
  it.each(cases)('%i tầng nổi, %i tầng hầm, %i trục: không đè chữ, không tràn khung', (floors, basements, risers) => {
    const drawing = drawingOf(project(floors, basements, risers));
    expect(layoutProblems(drawing)).toEqual([]);
    expect(textsOf(drawing).filter((shape) => shape.text.startsWith('khu dịch'))).toHaveLength(risers);
  });

  it('dự án mẫu và dự án mẫu thu còn 3 tầng vẫn gọn, tuyến ngoài công trình được ghi chú', () => {
    const sample = createSampleProject();
    expect(layoutProblems(drawingOf(sample))).toEqual([]);
    Object.assign(sample.info, { floors: 3, basements: 0 });
    const small = drawingOf(sample);
    expect(layoutProblems(small)).toEqual([]);
    expect(textsOf(small).some((shape) => shape.text.startsWith('Tầng phục vụ nằm ngoài công trình'))).toBe(true);
  });

  it('nhiều trục thoát, tên dài, nhiều thiết bị vẫn không đè chữ', () => {
    const input = project(21, 3, 8);
    input.info.projectName = 'Dự án mẫu khu hỗn hợp thương mại dịch vụ và căn hộ giai đoạn hai mở rộng';
    for (let i = 0; i < 4; i += 1) {
      input.drainage.groups.push({ ...newDrainGroup('stack'), id: `them-${i}`, name: 'Ống đứng thoát khu dịch vụ tầng kỹ thuật trục điển hình' });
    }
    expect(layoutProblems(drawingOf(input))).toEqual([]);
  });

  it('mỗi tuyến chỉ rẽ nhánh ở các tầng nó phục vụ', () => {
    const drawing = drawingOf(createSampleProject());
    const nodes = drawing.shapes.filter((shape) => shape.kind === 'circle' && shape.r === 3.5);
    // C1 19–21, C2 14–18, C3 9–13, C4 4–8, C5 B3–3 (không có tầng 0).
    expect(nodes).toHaveLength(3 + 5 + 5 + 5 + 6);
  });

  it('thiếu số tầng thì không vẽ; thiếu số liệu khác thì ghi "chưa có", không có NaN', () => {
    const empty = createEmptyProject();
    expect(missingFloorFields(buildSchematicData(empty, calculateProject(empty)))).toEqual(['số tầng nổi', 'số tầng hầm']);
    Object.assign(empty.info, { floors: 5, basements: 1 });
    const texts = textsOf(drawingOf(empty)).map((shape) => shape.text);
    expect(texts.join(' | ')).not.toMatch(/NaN|undefined|null|\?/);
    expect(texts.some((text) => text.includes('chưa có'))).toBe(true);
    expect(layoutProblems(drawingOf(empty))).toEqual([]);
  });
});
