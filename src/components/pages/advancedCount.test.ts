import { createElement, type FunctionComponent, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createSampleProject, defaultValueFor } from '../../constants/defaults';
import { calculateProject } from '../../engine/calculations';
import { getAt, setAt } from '../../state/paths';
import type { ProjectInput, SheetId } from '../../types/waterSystem';
import { ColdPage } from './ColdPage';
import { DrainagePage } from './DrainagePage';
import { GreasePage, SepticPage, TankPage } from './FixedSheetPage';
import { PumpPage } from './PumpPage';
import { advancedRows } from './simpleView';
import { StormPage } from './StormPage';
import { WaterPage } from './WaterPage';

const state = vi.hoisted(() => ({ project: null as unknown, calculation: null as unknown }));

vi.mock('../../state/ProjectContext', () => ({
  useProject: () => ({ input: state.project, calculation: state.calculation, setValue: () => {}, update: () => {} }),
}));
vi.mock('../../state/navigation', () => ({ useNavigation: () => ({ page: 'c0', focus: null, navigate: () => {} }) }));
// Khối chuyên sâu mặc định đóng: dựng sẵn cả tiêu đề lẫn nội dung để đếm.
vi.mock('antd', async (importOriginal) => ({
  ...(await importOriginal<typeof import('antd')>()),
  Collapse: ({ items }: { items: { label: ReactNode; children: ReactNode }[] }) =>
    createElement('div', null, createElement('header', null, items[0].label), createElement('article', null, items[0].children)),
}));

const PAGES: [SheetId, FunctionComponent][] = [
  ['c1', WaterPage],
  ['c2', TankPage],
  ['c3', PumpPage],
  ['c4', ColdPage],
  ['c5', DrainagePage],
  ['c6', StormPage],
  ['c7', SepticPage],
  ['c8', GreasePage],
];

/** Số đếm ở tiêu đề Hiệu chỉnh chuyên sâu và số ô mang nhãn đã sửa bên trong. */
function counts(project: ProjectInput, page: FunctionComponent) {
  state.project = project;
  state.calculation = calculateProject(project);
  const html = renderToStaticMarkup(createElement(page));
  const header = html.slice(html.indexOf('<header>'), html.indexOf('</header>'));
  const body = html.slice(html.indexOf('<article>'), html.lastIndexOf('</article>'));
  return {
    header: Number(/(\d+)(?:<!-- -->)? giá trị đã sửa/.exec(header)?.[1] ?? 0),
    labels: (body.match(/class="changed-mark"|\(đã sửa\)/g) ?? []).length,
    untouched: header.includes('Đang dùng giá trị mặc định'),
  };
}

/** Sửa mọi ô ở chuyên sâu của một mục thành giá trị khác mặc định. */
function editAll(sheet: SheetId) {
  let project = createSampleProject();
  const rows = advancedRows(calculateProject(project), sheet);
  for (const row of rows) {
    const standard = defaultValueFor(project, row.path!) as unknown;
    const base = standard ?? row.value;
    const next = typeof base === 'string' ? `${base} khác` : typeof base === 'number' ? base + 1 : 1;
    project = setAt(project, row.path!, next);
  }
  const edited = [...new Set(advancedRows(calculateProject(project), sheet).map((row) => row.path!))];
  return { project, expected: edited.filter((path) => getAt(project, path) !== defaultValueFor(project, path)).length };
}

describe('số giá trị đã sửa ở Hiệu chỉnh chuyên sâu', () => {
  it.each(PAGES)('%s: dự án mẫu có tiêu đề khớp số nhãn bên trong', (_, page) => {
    const { header, labels, untouched } = counts(createSampleProject(), page);
    expect(labels).toBe(header);
    expect(untouched).toBe(header === 0);
  });

  it.each(PAGES)('%s: sửa mọi ô chuyên sâu thì tiêu đề bằng số nhãn', (sheet, page) => {
    const { project, expected } = editAll(sheet);
    const { header, labels } = counts(project, page);
    expect(expected).toBeGreaterThan(0);
    expect(header).toBe(expected);
    expect(labels).toBe(expected);
  });
});
