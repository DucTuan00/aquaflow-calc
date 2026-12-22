import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import { extendedProject } from '../../engine/testProjects';
import { getAt, setAt } from '../../state/paths';
import type { ProjectInput, SheetId } from '../../types/waterSystem';
import { detailGroups } from '../result-panel/detailGroups';
import { missingItems } from '../simple/missing';
import { advancedRows, DRAWER_PATHS, locate, simpleInputs, totalLine } from './simpleView';

const SHEETS: SheetId[] = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
const PROJECTS: [string, () => ProjectInput][] = [
  ['dự án mẫu', createSampleProject],
  ['dự án trống', createEmptyProject],
  ['dự án mở rộng', extendedProject],
];

function leafPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value).flatMap(([key, item]) => leafPaths(item, prefix ? `${prefix}.${key}` : key));
}

/** Điền vào dự án trống đúng những trường người dùng thấy ở phần Nhập và drawer Sửa. */
function fillSimpleOnly(source: ProjectInput): ProjectInput {
  let project = createEmptyProject();
  for (const path of leafPaths(source)) {
    if (DRAWER_PATHS.some((pattern) => pattern.test(path))) project = setAt(project, path, getAt(source, path));
  }
  // Lặp vì có ô chỉ xuất hiện sau khi các ô khác đã nhập.
  for (let round = 0; round < 3; round += 1) {
    const calculation = calculateProject(project);
    for (const sheet of SHEETS) {
      for (const row of simpleInputs(calculation, sheet)) project = setAt(project, row.path!, getAt(source, row.path!));
    }
  }
  return project;
}

describe('phần Nhập', () => {
  it('chỉ điền phần Nhập của dự án trống là ra đủ mọi kết quả', () => {
    const { issues, sheets } = calculateProject(fillSimpleOnly(createSampleProject()));
    expect(issues).toEqual([]);
    for (const sheet of Object.values(sheets)) {
      expect(sheet.rows.filter((row) => row.status === 'check').map((row) => `${row.key} ${row.reason}`)).toEqual([]);
    }
  });

  it('điền phần Nhập theo số liệu mẫu, kể cả số ca, thì mọi kết quả bằng dự án mẫu', () => {
    const valuesOf = (project: ProjectInput) =>
      SHEETS.flatMap((sheet) => calculateProject(project).sheets[sheet].rows.map((row) => [row.key, row.value, row.status]));
    const source = createSampleProject();
    expect(source.water.areas.some((area) => area.shifts === 2)).toBe(true);
    expect(valuesOf(fillSimpleOnly(source))).toEqual(valuesOf(source));
  });

  it('số ca để trống không phải ô còn thiếu', () => {
    const project = createSampleProject();
    for (const area of project.water.areas) area.shifts = null;
    const calculation = calculateProject(project);
    expect(missingItems(calculation, 'c1')).toEqual([]);
    const shifts = simpleInputs(calculation, 'c1').filter((row) => row.cell.startsWith('I'));
    expect(shifts).toHaveLength(project.water.areas.length);
    expect(shifts.every((row) => row.optional)).toBe(true);
  });

  it('đưa hệ số βmax ra phần Nhập khi số người ngoài khoảng bảng tính tự tra', () => {
    const project = createSampleProject();
    project.water.areas[0].people = 40;
    const calculation = calculateProject(project);
    const beta = calculation.parts.water.J22;
    expect(beta.value).toBeNull();
    expect(simpleInputs(calculation, 'c1')).toContain(beta);
    expect(advancedRows(calculation, 'c1').map((row) => row.path)).not.toContain('water.betaMaxOverride');
  });

  it('đưa trị số a ra phần Nhập khi định mức không có trong bảng tra', () => {
    const project = createSampleProject();
    project.water.areas[0].rate = 90;
    const calculation = calculateProject(project);
    expect(simpleInputs(calculation, 'c4')).toEqual(expect.arrayContaining([totalLine(calculation).cells.N]));
    expect(advancedRows(calculation, 'c4').map((row) => row.path)).not.toContain('cold.aOverride');
  });

  it('cho chọn cỡ ống thoát ngay tại dòng khi tải vượt bảng 7-5, kể cả sau khi đã chọn', () => {
    const project = createSampleProject();
    project.drainage.groups[0].items = [{ fixture: 'washer', countSource: null, manualCount: 5000 }];
    const sizeOf = () => {
      const calculation = calculateProject(project);
      const size = calculation.sheets.c5.lines.find((item) => item.id === project.drainage.groups[0].id && item.kind === 'total')!.cells.I;
      return { calculation, size };
    };
    expect(sizeOf().size.value).toBeNull();
    for (const override of [null, 315]) {
      project.drainage.groups[0].sizeOverride = override;
      const { calculation, size } = sizeOf();
      expect(simpleInputs(calculation, 'c5')).toContain(size);
      expect(advancedRows(calculation, 'c5').map((row) => row.path)).not.toContain(size.path);
    }
  });

  it('cho chọn cỡ ống ngay tại dòng khi không cỡ nào đạt vận tốc', () => {
    const project = createSampleProject();
    for (const key of Object.keys(project.cold.routes[1].extra)) {
      project.cold.routes[1].extra[key as keyof (typeof project.cold.routes)[1]['extra']] = key === 'lavabo' ? 1 : null;
    }
    const calculation = calculateProject(project);
    const line = calculation.sheets.c4.lines.find((item) => item.id === project.cold.routes[1].id)!;
    expect(line.cells.T.value).toBeNull();
    expect(simpleInputs(calculation, 'c4')).toContain(line.cells.T);
  });
});

describe('không mất ô nào', () => {
  it.each(PROJECTS)('mọi ô sửa được nằm ở Nhập hoặc Hiệu chỉnh chuyên sâu (%s)', (_, create) => {
    const calculation = calculateProject(create());
    for (const sheet of SHEETS) {
      const simple = new Set(simpleInputs(calculation, sheet).map((row) => row.path));
      const advanced = new Set(advancedRows(calculation, sheet).map((row) => row.path));
      const editable = calculation.sheets[sheet].rows.filter((row) => row.path).map((row) => row.path);
      expect(editable.filter((path) => !simple.has(path) && !advanced.has(path)), sheet).toEqual([]);
      expect([...simple].filter((path) => advanced.has(path)), sheet).toEqual([]);
    }
  });

  it.each(PROJECTS)('các bảng ở chuyên sâu và phần Nhập của C.1, C.4 hiện đúng những ô đó (%s)', (_, create) => {
    const calculation = calculateProject(create());
    const { sheets, parts } = calculation;
    const areas = sheets.c1.lines.filter((line) => line.kind === 'item');
    const shownInputs = new Set([...areas.flatMap((line) => ['C', 'D', 'E', 'G', 'H', 'I'].map((column) => line.cells[column])), parts.water.J22]);
    expect(simpleInputs(calculation, 'c1').filter((row) => !shownInputs.has(row))).toEqual([]);

    const columns = new Set([totalLine(calculation).cells.N, ...sheets.c4.lines.flatMap((line) => [line.cells.S, line.cells.U, line.cells.T])]);
    expect(advancedRows(calculation, 'c4').filter((row) => !columns.has(row))).toEqual([]);
  });

  it.each(PROJECTS)('các bảng và danh sách của C.2, C.5–C.8 hiện đủ ô nhập và ô chuyên sâu (%s)', (_, create) => {
    const calculation = calculateProject(create());
    const { sheets } = calculation;
    const cellsOf = (sheet: SheetId, kind: 'item' | 'total', columns: string[]) =>
      new Set(sheets[sheet].lines.filter((line) => line.kind === kind).flatMap((line) => columns.flatMap((column) => line.cells[column] ?? [])));
    const notIn = (rows: ReturnType<typeof simpleInputs>, shown: Set<unknown>) => rows.filter((row) => !shown.has(row)).map((row) => row.key);

    // C.5: chiều dài và cỡ chọn tay trên dòng, số lượng trong drawer; chuyên sâu là bốn cột của dòng trục.
    expect(notIn(simpleInputs(calculation, 'c5'), new Set([...cellsOf('c5', 'total', ['G', 'I']), ...cellsOf('c5', 'item', ['D'])]))).toEqual([]);
    expect(notIn(advancedRows(calculation, 'c5'), cellsOf('c5', 'total', ['E', 'H', 'J', 'I']))).toEqual([]);
    // C.6: diện tích và số tầng gom trên dòng; chuyên sâu là q5 (một lần) và hệ số k.
    expect(notIn(simpleInputs(calculation, 'c6'), cellsOf('c6', 'item', ['C', 'D', 'ZZ']))).toEqual([]);
    const hidden = advancedRows(calculation, 'c6');
    expect(notIn(hidden.filter((row) => row.path !== 'storm.q5'), cellsOf('c6', 'item', ['G']))).toEqual([]);
    expect(hidden.filter((row) => row.path === 'storm.q5').length).toBeLessThanOrEqual(1);
    for (const [sheet, fields] of [['c2', ['E9', 'E29', 'G28', 'E32']], ['c7', ['D9']], ['c8', ['D11']]] as const) {
      expect(simpleInputs(calculation, sheet).map((row) => row.cell).sort(), sheet).toEqual([...fields].sort());
    }
  });

  it.each(PROJECTS)('chi tiết phép tính có đủ mọi ô, mỗi ô một lần (%s)', (_, create) => {
    for (const sheet of Object.values(calculateProject(create()).sheets)) {
      const keys = detailGroups(sheet).flatMap((group) => group.rows.map((row) => row.key));
      expect(keys.length, sheet.id).toBe(sheet.rows.length);
      expect(new Set(keys), sheet.id).toEqual(new Set(sheet.rows.map((row) => row.key)));
      expect(detailGroups(sheet).some((group) => group.title === 'Khác'), sheet.id).toBe(false);
    }
  });
});

describe('tìm chỗ của một ô', () => {
  const calculation = calculateProject(createSampleProject());

  it.each([
    ['c1', 'c1.J18', 'page'],
    ['c1', 'c1.H7', 'page'],
    ['c1', 'c1.I7', 'page'],
    ['c1', 'c1.J15', 'detail'],
    ['c3', 'c3.E21', 'page'],
    ['c3', 'c3.E43', 'page'],
    ['c3', 'c3.E24', 'advanced'],
    ['c3', 'c3.E14', 'detail'],
    ['c4', 'c4.D7', 'edit'],
    ['c4', 'c4.S7', 'advanced'],
    ['c4', 'c4.L7', 'detail'],
    ['c4', 'c4.R7', 'page'],
    ['c2', 'c2.E9', 'page'],
    ['c2', 'c2.E12', 'page'],
    ['c2', 'c2.E10', 'advanced'],
    ['c2', 'c2.E39', 'detail'],
    ['c5', 'c5.D6', 'detail'],
    ['c5', 'c5.G7', 'page'],
    ['c5', 'c5.H7', 'advanced'],
    ['c5', 'c5.I7', 'page'],
    ['c5', 'c5.L7', 'detail'],
    ['c6', 'c6.C7', 'page'],
    ['c6', 'c6.H7', 'page'],
    ['c6', 'c6.G7', 'advanced'],
    ['c6', 'c6.E7', 'detail'],
    ['c7', 'c7.D9', 'page'],
    ['c7', 'c7.D7', 'page'],
    ['c7', 'c7.G6', 'advanced'],
    ['c7', 'c7.D6', 'detail'],
    ['c8', 'c8.D11', 'page'],
    ['c8', 'c8.D6', 'page'],
    ['c8', 'c8.D9', 'advanced'],
  ] as const)('%s %s → %s', (sheet, key, kind) => {
    expect(calculation.sheets[sheet].rows.some((row) => row.key === key)).toBe(true);
    expect(locate(calculation, sheet, key).kind).toBe(kind);
  });

  it('trị số a của từng tuyến dẫn về ô dùng chung', () => {
    expect(locate(calculation, 'c4', 'c4.N7')).toEqual({ kind: 'advanced', key: totalLine(calculation).cells.N.key });
  });

  it('số thiết bị nhập tay của C.5, nguồn trục gom và thiết bị mưa dẫn vào drawer Sửa', () => {
    const project = createSampleProject();
    project.drainage.groups[1].items[0] = { fixture: 'lavabo', countSource: null, manualCount: null };
    const other = calculateProject(project);
    const count = other.sheets.c5.rows.find((row) => row.path === 'drainage.groups.1.items.0.manualCount')!;
    expect(locate(other, 'c5', count.key)).toEqual({ kind: 'edit', key: count.key, id: project.drainage.groups[1].id });

    const trunk = project.storm.areas.findIndex((area) => area.kind === 'trunk');
    for (const path of [`storm.areas.${trunk}.sourceId`, `storm.areas.${trunk}.devices`]) {
      expect(locate(calculation, 'c6', `path:${path}`)).toMatchObject({ kind: 'edit', id: project.storm.areas[trunk].id });
    }
    expect(locate(calculation, 'c6', 'path:storm.roofTotalDevices')).toMatchObject({ kind: 'edit', id: 'ROOF_TOTAL' });
    expect(locate(calculation, 'c5', 'path:drainage.groups.2.items.0.countSource')).toMatchObject({
      kind: 'edit',
      id: project.drainage.groups[2].id,
    });
  });

  it('lỗi khu căn hộ dẫn vào chuyên sâu, lỗi tuyến thành phần dẫn vào drawer Sửa', () => {
    expect(locate(calculation, 'c1', 'path:water.areas').kind).toBe('advanced');
    const index = createSampleProject().cold.routes.findIndex((route) => route.components.length > 0);
    const place = locate(calculation, 'c4', `path:cold.routes.${index}.components.0.routeId`);
    expect(place).toMatchObject({ kind: 'edit', id: createSampleProject().cold.routes[index].id });
  });
});

describe('danh sách còn thiếu', () => {
  it('dự án mẫu không thiếu gì', () => {
    const calculation = calculateProject(createSampleProject());
    for (const sheet of SHEETS) expect(missingItems(calculation, sheet), sheet).toEqual([]);
  });

  it('trục gom chưa chọn nguồn và số lượng trong drawer được tính vào số ô cần nhập', () => {
    const project = createSampleProject();
    project.storm.areas.find((area) => area.kind === 'trunk')!.sourceId = null;
    project.drainage.groups[0].items[0] = { fixture: 'toilet', countSource: null, manualCount: null };
    const calculation = calculateProject(project);
    const index = project.storm.areas.findIndex((area) => area.kind === 'trunk');
    expect(missingItems(calculation, 'c6')).toEqual([
      expect.objectContaining({ empty: true, target: { page: 'c6', key: `path:storm.areas.${index}.sourceId` } }),
    ]);
    expect(missingItems(calculation, 'c5').filter((item) => item.empty)).toHaveLength(1);
  });

  it('dự án trống: kể ô trống của trang và mục khác cần nhập trước, không kèm địa chỉ ô', () => {
    const calculation = calculateProject(createEmptyProject());
    for (const sheet of SHEETS) {
      const texts = missingItems(calculation, sheet).map((item) => item.text);
      expect(texts.length, sheet).toBeGreaterThan(0);
      expect(texts.filter((text) => /\(C\.\d/.test(text) || text.includes('"')), sheet).toEqual([]);
    }
    expect(missingItems(calculation, 'c3').map((item) => item.text)).toContain('Cần nhập đủ dữ liệu ở mục C.1');
  });
});

describe('nguồn của dữ liệu thiếu', () => {
  it('dự án trống được nhắc C.4 chưa có thiết bị ở tuyến nào', () => {
    const texts = missingItems(calculateProject(createEmptyProject()), 'c4').map((item) => item.text);
    expect(texts).toContain('Chưa có thiết bị ở tuyến nào: bấm Sửa để nhập số thiết bị');
  });

  it('hệ số tuyến thành phần sai được chỉ về đúng C.4, không về mục dùng lưu lượng đó', () => {
    const project = createSampleProject();
    const index = project.cold.routes.findIndex((route) => route.components.length > 0);
    project.cold.routes[index].components[0].factor = -2;
    const calculation = calculateProject(project);
    expect(missingItems(calculation, 'c4')).toEqual([
      expect.objectContaining({ target: { page: 'c4', key: `path:cold.routes.${index}.components.0.factor` } }),
    ]);
    expect(missingItems(calculation, 'c3').map((item) => item.text)).toEqual(['Cần nhập đủ dữ liệu ở mục C.4']);
  });
});
