import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject, newDrainGroup, newRoute } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import type { ProjectInput } from '../../types/waterSystem';
import { COLORS, textBox, type Box, type Drawing, type Point, type TextShape } from './canvas';
import { buildDrawing } from './layout';
import { type DrawingKind, DRAWINGS } from './parts/frame';
import { buildSchematicData, missingFloorFields } from './schematicData';
import { autoZones, floorOf } from './zoning';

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

/** Dự án mẫu có các trục ở C.4 đúng như luật chia zone, thêm `parallel` trục song song ở zone trên cùng. */
function zonedProject(floors: number, basements: number, parallel = 0): ProjectInput {
  const input = project(floors, basements, 0);
  const zones = autoZones(floors, basements);
  [...zones, ...Array.from({ length: parallel }, () => zones[0])].forEach((zone, i) => {
    input.cold.routes.push({
      ...newRoute(zone.type),
      id: `r${i}`,
      name: `Trục đứng cấp nước khu dịch vụ số ${i + 1} (phân vùng ${zone.number})`,
      floorFrom: floorOf(zone.low, basements),
      floorTo: floorOf(zone.high, basements),
      components: [{ routeId: 'tang-dh', factor: 3 }],
    });
  });
  return input;
}

const KINDS = Object.keys(DRAWINGS) as DrawingKind[];
const drawingOf = (input: ProjectInput, kind: DrawingKind = 'supply') => buildDrawing(buildSchematicData(input, calculateProject(input)), kind);
const problemsOf = (input: ProjectInput) => KINDS.flatMap((kind) => layoutProblems(drawingOf(input, kind)).map((text) => `${kind}: ${text}`));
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

/** Số chỗ hai ống thoát đi hai nơi xả khác nhau cắt hoặc chạm nhau (đọc như nối vào nhau). */
function drainCrossings(drawing: Drawing): number {
  const pipes = drawing.shapes.flatMap((shape) =>
    shape.kind === 'line' && shape.pipe && (shape.color === COLORS.drain || shape.color === COLORS.rain) ? [shape.points] : [],
  );
  const segments = (points: Point[]) => points.slice(1).map((end, i) => [points[i], end] as const);
  const between = (value: number, a: number, b: number) => value >= Math.min(a, b) && value <= Math.max(a, b);
  let count = 0;
  pipes.forEach((first, i) => {
    pipes.forEach((second, j) => {
      // Cùng điểm cuối là cùng nơi xả.
      if (i === j || String(first[first.length - 1]) === String(second[second.length - 1])) return;
      for (const [a, b] of segments(first)) {
        for (const [c, d] of segments(second)) {
          if (a[1] === b[1] && c[0] === d[0] && between(c[0], a[0], b[0]) && between(a[1], c[1], d[1])) count += 1;
        }
      }
    });
  });
  return count;
}

/** Điểm giao giữa đoạn ngang của ống này và đoạn dọc của ống khác, không tính chỗ nối ở đầu đoạn. */
function crossings(drawing: Drawing, colors: string[], others: string[] = colors): Point[] {
  const pipes = drawing.shapes.flatMap((shape) => (shape.kind === 'line' && shape.pipe ? [shape] : []));
  const segments = (points: Point[]) => points.slice(1).map((end, i) => [points[i], end] as const);
  const inside = (value: number, a: number, b: number) => value > Math.min(a, b) && value < Math.max(a, b);
  const found: Point[] = [];
  for (const first of pipes.filter((pipe) => colors.includes(pipe.color))) {
    for (const second of pipes.filter((pipe) => others.includes(pipe.color) && pipe !== first)) {
      for (const [a, b] of segments(first.points)) {
        for (const [c, d] of segments(second.points)) {
          if (a[1] === b[1] && c[0] === d[0] && inside(c[0], a[0], b[0]) && inside(a[1], c[1], d[1])) found.push([c[0], a[1]]);
        }
      }
    }
  }
  return found;
}

const dotsOf = (drawing: Drawing) =>
  drawing.shapes.flatMap((shape) => (shape.kind === 'circle' && shape.fill === COLORS.vent ? [`${shape.cx},${shape.cy}`] : []));

/** Chỗ ống cắt nhau mà người đọc có thể hiểu nhầm. */
function misleading(input: ProjectInput): string[] {
  const supply = drawingOf(input, 'supply');
  const drainage = drawingOf(input, 'drainage');
  const dots = new Set(dotsOf(drainage));
  const water: string[] = [COLORS.supply, COLORS.discharge];
  return [
    ...crossings(supply, water).map((point) => `cấp cắt nhau tại ${point}`),
    ...crossings(drainage, [COLORS.drain, COLORS.rain]).map((point) => `thoát cắt nhau tại ${point}`),
    ...crossings(drainage, [COLORS.vent], [COLORS.drain])
      .filter((point) => !dots.has(String(point)))
      .map((point) => `thông hơi cắt ống thoát không có chấm nối tại ${point}`),
    ...crossings(drainage, [COLORS.vent], [COLORS.rain]).map((point) => `thông hơi cắt ống mưa tại ${point}`),
  ];
}

const textList = (input: ProjectInput, kind: DrawingKind = 'supply') => textsOf(drawingOf(input, kind)).map((shape) => shape.text);
const FLOORS = [1, 4, 5, 8, 10, 11, 21, 30, 39, 40, 50, 60];
const sizes = FLOORS.flatMap((floors) => [0, 3].map((basements) => [floors, basements] as const));

describe('bố cục sơ đồ', () => {
  it.each(sizes)('%i tầng nổi, %i tầng hầm: cả hai hình không đè chữ, không tràn khung, không cắt gây hiểu nhầm', (floors, basements) => {
    // Tự chia (chưa khai trục hoặc trục không khớp), theo C.4, và thêm trục song song.
    const variants = [project(floors, basements, 0), project(floors, basements, 8), zonedProject(floors, basements), zonedProject(floors, basements, 3)];
    for (const input of variants) {
      expect(problemsOf(input)).toEqual([]);
      expect(misleading(input)).toEqual([]);
    }
  });

  it('dự án mẫu vẽ theo C.4; thu còn 3 tầng thì tự chia và có ghi chú', () => {
    const sample = createSampleProject();
    expect(problemsOf(sample)).toEqual([]);
    expect(textList(sample)).toEqual(expect.arrayContaining(['Zone 1 · C1', 'Zone 5 · C5', 'T19–T21', 'B3–T3']));
    expect(textList(sample).some((text) => text.startsWith('Zone chia tự động'))).toBe(false);
    Object.assign(sample.info, { floors: 3, basements: 0 });
    expect(problemsOf(sample)).toEqual([]);
    expect(textList(sample)).toContain('Nhà dưới 5 tầng dùng một ống đứng; chưa có đường kính vì C.4 chưa khai đúng phạm vi này.');
    expect(textList(sample)).toContain('D chưa có');
  });

  it('nhà dưới 5 tầng: một ống đứng, không bơm tăng áp, không ống đứng thông hơi, ống thoát vượt mái', () => {
    const input = project(4, 1, 0);
    const supply = textList(input);
    expect(supply).toEqual(expect.arrayContaining(['Ống đứng', 'cấp nước', 'Bể nước mái', 'B1–T4']));
    expect(supply.filter((text) => /Zone \d|tăng áp|tích áp/.test(text))).toEqual([]);
    const drainage = textList(input, 'drainage');
    expect(drainage.filter((text) => text === 'Thông hơi vượt')).toHaveLength(4);
    expect(drainage).toContain('mái 0,7 m');
    expect(dotsOf(drawingOf(input, 'drainage'))).toEqual([]);
    expect(drainage).not.toContain('D200');
    expect(drainage.join(' ')).toContain('trục thông hơi khai ở C.5 không thể hiện');
  });

  it.each([
    [5, [5, 1]],
    [8, [8, 3, 1]],
    [21, [21, 16, 11, 6, 1]],
  ])('nhà %i tầng: ống thông hơi nối mọi trục thoát ở đỉnh, mỗi 5 tầng và tầng 1', (floors, tied) => {
    const input = createSampleProject();
    Object.assign(input.info, { floors, basements: 0 });
    const dots = dotsOf(drawingOf(input, 'drainage'));
    expect(dots).toHaveLength(tied.length * 4);
    expect(new Set(dots.map((dot) => dot.split(',')[1])).size).toBe(tied.length);
    expect(textList(input, 'drainage')).toEqual(expect.arrayContaining(['Vượt mái 0,7 m', 'D200']));
  });

  it('thiếu trục thông hơi ở C.5 thì vẫn vẽ ống chung và ghi D chưa có', () => {
    const input = createSampleProject();
    input.drainage.groups = input.drainage.groups.filter((group) => group.type !== 'vent');
    expect(textList(input, 'drainage')).toContain('D chưa có');
    expect(misleading(input)).toEqual([]);
  });

  it.each([
    [4, 2],
    [5, 2],
    [6, 3],
    [21, 8],
  ])('nhà %i tầng có %i ống kiểm tra trên mỗi trục thoát', (floors, count) => {
    const ports = drawingOf(project(floors, 0, 0), 'drainage').shapes.filter((shape) => shape.kind === 'rect' && shape.w === 6);
    // Bốn trục thoát và một ký hiệu ở chú giải.
    expect(ports).toHaveLength(count * 4 + 1);
  });

  it('nơi xả: bể đổ vào hố ga nước thải, mưa ra hố ga riêng; hố bơm thoát sàn hầm chỉ vẽ khi có hầm và bể đặt tại sàn hầm 1', () => {
    const texts = (basements: number) => textList(project(21, basements, 0), 'drainage');
    expect(texts(3)).toEqual(
      expect.arrayContaining([
        'Bể tự hoại',
        'Bể tách mỡ',
        'Hố ga thoát nước thải',
        'Hố ga thoát mưa',
        '2 hố bơm thoát sàn hầm',
        'Mỗi hố: 2 bơm luân phiên',
        'Bơm lên trần hầm 1 ra hạ tầng',
      ]),
    );
    expect(texts(0).filter((text) => /hố bơm|luân phiên|Thoát sàn/.test(text))).toEqual([]);

    // Khi có hầm: bể tự hoại và bể tách mỡ nằm trên sàn Hầm 1 (cao hơn sàn hầm sâu nhất).
    const withBasement = drawingOf(project(21, 3, 0), 'drainage');
    const b1Text = textsOf(withBasement).find((shape) => shape.text === 'Hầm 1')!;
    const b3Text = textsOf(withBasement).find((shape) => shape.text === 'Hầm 3')!;
    const septicBasement = textsOf(withBasement).find((shape) => shape.text === 'Bể tự hoại')!;
    const greaseBasement = textsOf(withBasement).find((shape) => shape.text === 'Bể tách mỡ')!;
    expect(septicBasement.y).toBeGreaterThan(b1Text.y);
    expect(septicBasement.y).toBeLessThan(b3Text.y);
    expect(greaseBasement.y).toBeGreaterThan(b1Text.y);
    expect(greaseBasement.y).toBeLessThan(b3Text.y);

    // Khi không có hầm: bể nằm dưới sàn Tầng 1.
    const noBasement = drawingOf(project(21, 0, 0), 'drainage');
    const t1Text = textsOf(noBasement).find((shape) => shape.text === 'Tầng 1')!;
    const septicGround = textsOf(noBasement).find((shape) => shape.text === 'Bể tự hoại')!;
    const greaseGround = textsOf(noBasement).find((shape) => shape.text === 'Bể tách mỡ')!;
    expect(septicGround.y).toBeGreaterThan(t1Text.y);
    expect(greaseGround.y).toBeGreaterThan(t1Text.y);
  });

  it('nhà từ 40 tầng: bể trung gian ở level 20, hai cụm bơm chuyển, phần C.3 chưa tính được ghi rõ', () => {
    const drawing = drawingOf(project(45, 3, 0));
    const texts = textsOf(drawing).map((shape) => shape.text);
    expect(texts).toEqual(
      expect.arrayContaining([
        'Tầng kỹ thuật',
        'Bể nước trung gian',
        'Bơm tăng áp: chưa tính',
        'Bơm chuyển lên mái: chưa tính',
        'Zone 7',
        'Zone 11',
        'T43–T45',
        'T14–T16',
      ]),
    );
    expect(texts.join(' ')).toContain('chưa tách hai đoạn');
    // Level 20 là tầng 17: không có nhánh tới thiết bị.
    const label = textsOf(drawing).find((shape) => shape.text === 'Tầng 17')!;
    const branches = drawing.shapes.filter((shape) => shape.kind === 'circle' && shape.r === 3.5 && Math.abs(shape.cy - label.y) < 100);
    expect(branches).toEqual([]);
  });

  it('trục song song với tên dài: mỗi trục một cột có tên', () => {
    const input = zonedProject(30, 3, 3);
    const columns = autoZones(30, 3).length + 3;
    expect(textsOf(drawingOf(input)).filter((shape) => shape.text.startsWith('Khu dịch'))).toHaveLength(columns);
    expect(problemsOf(input)).toEqual([]);
  });

  it('nhà dưới 5 tầng đủ đường kính thì không ghi chú, kể cả khi C.4 còn trục thừa', () => {
    const input = project(4, 0, 0);
    for (const [type, floorFrom] of [['gravity', 1], ['boosted', 2]] as const) {
      input.cold.routes.push({ ...newRoute(type), id: type, name: type, floorFrom, floorTo: 4, components: [{ routeId: 'tang-dh', factor: 3 }] });
    }
    const texts = textList(input);
    expect(texts.filter((text) => /Zone|Nhà dưới 5 tầng|D chưa có/.test(text))).toEqual([]);
  });

  it('chú giải chỉ liệt kê thứ có trên hình', () => {
    const LABELS: Record<DrawingKind, string[]> = {
      supply: ['Cấp nước lạnh', 'Bơm chuyển lên bể', 'Tới thiết bị vệ sinh'],
      drainage: ['Thoát nước', 'Thông hơi', 'Thoát mưa', 'Ống kiểm tra'],
    };
    // Chú giải nằm dưới cùng; "Thông hơi" còn là tên ống đứng ở đầu hình.
    const legendOf = (input: ProjectInput, kind: DrawingKind) => {
      const drawing = drawingOf(input, kind);
      const title = textsOf(drawing).find((shape) => shape.text === DRAWINGS[kind].title)!;
      return textsOf(drawing)
        .filter((shape) => shape.y > title.y - 20 && LABELS[kind].includes(shape.text))
        .map((shape) => shape.text);
    };
    const withoutStacks = (floors: number, basements: number) => {
      const input = project(floors, basements, 0);
      input.drainage.groups = input.drainage.groups.filter((group) => group.type !== 'stack');
      return input;
    };

    for (const floors of [4, 21]) expect(legendOf(project(floors, 1, 0), 'supply')).toEqual(LABELS.supply);
    expect(legendOf(project(21, 1, 0), 'drainage')).toEqual(LABELS.drainage);
    expect(legendOf(project(4, 1, 0), 'drainage')).toEqual(['Thoát nước', 'Thoát mưa', 'Ống kiểm tra']);
    expect(textList(project(4, 1, 0), 'drainage')).not.toContain('Thông hơi');
    // Không có trục thoát: hố thu tầng hầm vẫn có ống đẩy, không hầm thì không còn ống thoát nào.
    expect(legendOf(withoutStacks(4, 1), 'drainage')).toEqual(['Thoát nước', 'Thoát mưa']);
    expect(legendOf(withoutStacks(4, 0), 'drainage')).toEqual(['Thoát mưa']);
    expect(legendOf(withoutStacks(8, 0), 'drainage')).toEqual(['Thông hơi', 'Thoát mưa']);
    // Chưa khai lượng mưa thì ống mưa vẫn được vẽ (ghi "chưa có") nên vẫn có chú giải.
    const noStorm = project(4, 0, 0);
    noStorm.storm.areas = [];
    expect(legendOf(noStorm, 'drainage')).toContain('Thoát mưa');
    expect(problemsOf(withoutStacks(4, 0))).toEqual([]);
  });

  it('mỗi hình có khung tên, chú giải và nội dung của riêng mình', () => {
    const texts = (kind: DrawingKind) => textsOf(drawingOf(createSampleProject(), kind)).map((shape) => shape.text);
    const supply = texts('supply');
    const drainage = texts('drainage');
    expect(supply).toEqual(expect.arrayContaining(['Sơ đồ nguyên lý cấp nước', 'Bể nước mái', 'Cấp nước lạnh', 'Tầng 21', 'Hầm 3']));
    expect(drainage).toEqual(expect.arrayContaining(['Sơ đồ nguyên lý thoát nước', 'Bể tự hoại', 'Thoát nước', 'Thông hơi', 'Tầng 21', 'Hầm 3']));
    expect(supply).not.toContain('Bể tự hoại');
    expect(drainage).not.toContain('Bể nước mái');
  });

  // Khung xem ở 1440×900: trừ menu, lề, đầu trang và thanh công cụ còn khoảng 1140 × 740.
  it.each(KINDS)('dự án mẫu, hình %s: chữ còn ít nhất 9px khi thu vừa màn hình 1440×900', (kind) => {
    const drawing = drawingOf(createSampleProject(), kind);
    const scale = Math.min(1140 / drawing.width, 740 / drawing.height, 1);
    expect(Math.min(...textsOf(drawing).map((shape) => shape.size)) * scale).toBeGreaterThanOrEqual(9);
  });

  it('nhiều trục thoát, tên dài, nhiều thiết bị vẫn không đè chữ', () => {
    const input = project(21, 3, 8);
    input.info.projectName = 'Dự án mẫu khu hỗn hợp thương mại dịch vụ và căn hộ giai đoạn hai mở rộng';
    for (let i = 0; i < 4; i += 1) {
      input.drainage.groups.push({ ...newDrainGroup('stack'), id: `them-${i}`, name: 'Ống đứng thoát khu dịch vụ tầng kỹ thuật trục điển hình' });
    }
    expect(problemsOf(input)).toEqual([]);
  });

  it('dự án mẫu không có ống thoát nào cắt ống đi nơi xả khác', () => {
    expect(drainCrossings(drawingOf(createSampleProject(), 'drainage'))).toBe(0);
  });

  it('khai trục thoát theo thứ tự bất kỳ, có hay không thông hơi, vẫn không cắt nhau', () => {
    for (const [floors, basements, risers] of [[3, 0, 1], [30, 3, 8]]) {
      const input = project(floors, basements, risers);
      const stacks = input.drainage.groups.filter((group) => group.type === 'stack' && group.items.every((item) => item.countSource !== 'TOTAL'));
      const others = input.drainage.groups.filter((group) => !stacks.includes(group));
      for (const count of [1, 2, 3, stacks.length, stacks.length * 3]) {
        for (let shift = 0; shift < stacks.length; shift += 1) {
          const rotated = Array.from({ length: count }, (_, i) => {
            const group = stacks[(i + shift) % stacks.length];
            return { ...group, id: `${group.id}-${i}` };
          }).reverse();
          for (const keep of [others, []]) {
            input.drainage.groups = [...rotated, ...keep];
            expect(drainCrossings(drawingOf(input, 'drainage')), `${count} trục, lệch ${shift}`).toBe(0);
          }
        }
      }
    }
  });

  it('ống tự chảy nối liền đáy bể mái', () => {
    const drawing = drawingOf(createSampleProject());
    const tank = drawing.shapes.find((shape) => shape.kind === 'rect' && shape.fill === COLORS.water && shape.y < 100);
    const bottom = tank?.kind === 'rect' ? tank.y + tank.h : null;
    const starts = drawing.shapes.flatMap((shape) =>
      shape.kind === 'line' && shape.pipe && shape.color === COLORS.supply && shape.points[0][1] < 100 ? [shape.points[0][1]] : [],
    );
    expect(starts.length).toBeGreaterThan(0);
    expect(new Set(starts)).toEqual(new Set([bottom]));
  });

  it('mỗi tuyến chỉ rẽ nhánh ở các tầng nó phục vụ', () => {
    const drawing = drawingOf(createSampleProject());
    const legend = textsOf(drawing).find((shape) => shape.text === 'Tới thiết bị vệ sinh')!;
    const nodes = drawing.shapes.filter((shape) => shape.kind === 'circle' && shape.r === 3.5 && shape.cy < legend.y - 40);
    // C1 19–21, C2 14–18, C3 9–13, C4 4–8, C5 B3–3 (không có tầng 0).
    expect(nodes).toHaveLength(3 + 5 + 5 + 5 + 6);
  });

  it('thiếu số tầng thì không vẽ; thiếu số liệu khác thì ghi "chưa có", không có NaN', () => {
    const empty = createEmptyProject();
    expect(missingFloorFields(buildSchematicData(empty, calculateProject(empty)))).toEqual(['số tầng nổi', 'số tầng hầm']);
    Object.assign(empty.info, { floors: 5, basements: 1 });
    for (const kind of KINDS) {
      const texts = textsOf(drawingOf(empty, kind)).map((shape) => shape.text);
      expect(texts.join(' | '), kind).not.toMatch(/NaN|undefined|null|\?/);
      expect(texts.some((text) => text.includes('chưa có')), kind).toBe(true);
    }
    expect(problemsOf(empty)).toEqual([]);
  });
});
