// C.4: mỗi tuyến một dòng (thiết bị, cỡ ống, lưu lượng, vận tốc); thành phần sửa trong drawer.
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Dropdown, Space } from 'antd';
import { useState } from 'react';
import { FIXTURES, newRoute } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import { C4_COLUMNS, ROUTE_SECTIONS } from '../../engine/sheets/c4Cold';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, ProjectInput, RouteType, SheetLine } from '../../types/waterSystem';
import { ColdRouteDrawer } from '../input-panel/ColdRouteDrawer';
import { FieldTable } from '../input-panel/FieldTable';
import { CellView } from '../result-panel/CellView';
import { LineTable } from '../result-panel/LineTable';
import { shortRiserName } from '../schematic/parts/risers';
import { DropIcon } from '../simple/graphics';
import { CardTitle } from '../simple/Panel';
import { MissingList, Verdict } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import { fixtureSummary, routeSummary } from './routeSummary';
import { advancedRows, simpleInputs, totalLine } from './simpleView';

/** Nơi đang dùng một tuyến (để cảnh báo trước khi xóa). */
function usesOf(input: ProjectInput, id: string): string[] {
  return [
    ...input.cold.routes.filter((r) => r.components.some((c) => c.routeId === id)).map((r) => `Tuyến "${r.name}"`),
    ...input.drainage.groups.filter((g) => g.items.some((i) => i.countSource === id)).map((g) => `C.5 "${g.name}"`),
    ...(input.pump.booster.sourceRouteId === id ? ['C.3 bơm tăng áp'] : []),
  ];
}

/** Cỡ ống, lưu lượng và vận tốc của một tuyến; ô chưa tự chọn được cỡ thì cho chọn ngay tại chỗ. */
function Hydraulics({ line, manual }: { line: SheetLine; manual: CalcRow | undefined }) {
  const { T, P, R } = line.cells;
  const number = (row: CalcRow) => (row.value === null ? '—' : formatValue(row.value, row.digits));
  return (
    <>
      <div className="route-size" data-row={manual ? undefined : T.key}>
        <span className="field-label">Cỡ ống</span>
        {manual ? <SimpleField row={manual} /> : <strong>{T.value === null ? '—' : `D${number(T)}`}</strong>}
      </div>
      <div className="route-flow" data-row={P.key}>
        <span className="field-label">Lưu lượng</span>
        <span>
          <strong>{number(P)}</strong> l/s
        </span>
      </div>
      <div className="route-speed" data-row={R.key}>
        <span className="field-label">Vận tốc</span>
        <span>
          <strong>{number(R)}</strong> m/s
        </span>
        <Verdict row={R} fail="Ngoài khoảng 1–2 m/s" />
      </div>
    </>
  );
}

export function ColdPage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c4;
  const routes = input.cold.routes;
  const total = totalLine(calculation);
  const inputs = new Set(simpleInputs(calculation, 'c4'));
  const hidden = advancedRows(calculation, 'c4');
  const hiddenKeys = new Set(hidden.map((row) => row.key));
  const manual = (line: SheetLine) => (inputs.has(line.cells.T) ? line.cells.T : undefined);
  const a = total.cells.N;

  const move = (index: number, step: -1 | 1) =>
    update((draft) => {
      const list = draft.cold.routes;
      [list[index], list[index + step]] = [list[index + step], list[index]];
    });
  /** Tuyến `from` có lấy tuyến `to` làm thành phần không. */
  const refers = (from: number, to: number) => routes[from]?.components.some((c) => c.routeId === routes[to]?.id);

  const remove = (index: number) => {
    const route = routes[index];
    const uses = usesOf(input, route.id);
    modal.confirm({
      title: `Xóa tuyến "${route.name}"?`,
      content:
        uses.length > 0
          ? `Tuyến đang được dùng ở: ${uses.join(', ')}. Các liên kết này sẽ bị gỡ (C.5 chuyển sang nhập tay, C.3 cần chọn lại tuyến).`
          : undefined,
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () =>
        update((draft) => {
          draft.cold.routes.splice(index, 1);
          for (const other of draft.cold.routes) other.components = other.components.filter((c) => c.routeId !== route.id);
          for (const group of draft.drainage.groups) {
            for (const item of group.items) if (item.countSource === route.id) item.countSource = null;
          }
          if (draft.pump.booster.sourceRouteId === route.id) draft.pump.booster.sourceRouteId = null;
        }),
    });
  };

  const add = (type: RouteType) => {
    const route = newRoute(type);
    update((draft) => {
      const last = draft.cold.routes.map((r) => r.type).lastIndexOf(type);
      draft.cold.routes.splice(last < 0 ? draft.cold.routes.length : last + 1, 0, route);
    });
    setEditing(route.id);
  };

  const routeRow = (line: SheetLine) => {
    const index = routes.findIndex((r) => r.id === line.id);
    const route = routes[index];
    return (
      <div key={line.row} className="route-row">
        <div className="route-main">
          <strong>{route.name}</strong>
          <span className="route-summary">{routeSummary(route, routes)}</span>
        </div>
        <Hydraulics line={line} manual={manual(line)} />
        <Space.Compact className="route-actions">
          <Button size="small" icon={<EditOutlined />} aria-label={`Sửa tuyến ${route.name}`} onClick={() => setEditing(route.id)}>
            Sửa
          </Button>
          <Dropdown
            trigger={['click']}
            menu={{
              items: [
                { key: 'up', icon: <ArrowUpOutlined />, label: 'Đưa lên', disabled: index === 0 || refers(index, index - 1) },
                { key: 'down', icon: <ArrowDownOutlined />, label: 'Đưa xuống', disabled: index === routes.length - 1 || refers(index + 1, index) },
                { key: 'remove', icon: <DeleteOutlined />, label: 'Xóa tuyến', danger: true },
              ],
              onClick: ({ key }) => (key === 'remove' ? remove(index) : move(index, key === 'up' ? -1 : 1)),
            }}
          >
            <Button size="small" icon={<EllipsisOutlined />} aria-label={`Thao tác khác với tuyến ${route.name}`} />
          </Dropdown>
        </Space.Compact>
      </div>
    );
  };

  const totalCounts = Object.fromEntries(FIXTURES.map((f) => [f, total.cells[C4_COLUMNS[f]].value]));
  const added = routes.filter((route) => route.includeInTotal).map((route) => shortRiserName(route.name));
  const name = (line: SheetLine) => line.title;
  /** Ô chuyên sâu của một hàng; ô đã đưa ra phần Nhập thì không hiện lại. */
  const advancedCell = (column: string) => ({
    render: (line: SheetLine) => {
      const row = line.cells[column];
      return row && hiddenKeys.has(row.key) ? <CellView row={row} compact plain /> : null;
    },
  });

  return (
    <SimpleFrame
      sheet={sheet}
      purpose="Chọn cỡ ống cấp nước lạnh cho từng tuyến."
      onEdit={setEditing}
      advanced={
        <>
          {hiddenKeys.has(a.key) && <FieldTable sections={[{ title: '', rows: [{ ...a, label: 'Trị số a (dùng chung cho mọi tuyến)' }] }]} />}
          <LineTable
            lines={sheet.lines}
            nameTitle="Tuyến"
            name={name}
            columns={[
              { title: 'Vật liệu ống', width: 150, ...advancedCell('S') },
              { title: 'Áp lực PN', width: 150, ...advancedCell('U') },
              { title: 'Cỡ ống: tự chọn / chọn tay', width: 170, ...advancedCell('T') },
            ]}
          />
        </>
      }
    >
      <MissingList sheet="c4" />
      {inputs.has(a) && (
        <Card size="small" className="input-card" title="Cần nhập thêm">
          <div className="field-row">
            <SimpleField row={a} label="Trị số a (định mức khu căn hộ không có trong bảng tra)" className="field-wide" />
          </div>
        </Card>
      )}
      <Card
        size="small"
        className="input-card"
        title={<CardTitle icon={<DropIcon />}>Các tuyến ống</CardTitle>}
        extra={
          <Dropdown
            trigger={['click']}
            menu={{
              items: (Object.keys(ROUTE_SECTIONS) as RouteType[]).map((key) => ({ key, label: ROUTE_SECTIONS[key] })),
              onClick: ({ key }) => add(key as RouteType),
            }}
          >
            <Button size="small" icon={<PlusOutlined />}>
              Thêm tuyến
            </Button>
          </Dropdown>
        }
      >
        <div className="route-head">
          <span>Tuyến và thiết bị</span>
          <span>Cỡ ống</span>
          <span>Lưu lượng</span>
          <span>Vận tốc</span>
          <span />
        </div>
        {sheet.lines.map((line) => {
          if (line.kind === 'section') {
            return (
              <div key={line.row} className="list-section">
                {line.title}
              </div>
            );
          }
          if (line.kind === 'item') return routeRow(line);
          return null;
        })}
        <div className="route-row route-total">
          <div className="route-main">
            <strong>Ống phân phối chung</strong>
            <span className="route-summary">{added.length > 0 ? `Cộng từ: ${added.join(', ')}` : 'Chưa tuyến nào bật Cộng vào tổng'}</span>
            <span className="route-summary">{fixtureSummary(totalCounts).join(' · ') || 'Chưa có thiết bị'}</span>
          </div>
          <Hydraulics line={total} manual={manual(total)} />
          <span className="route-actions" />
        </div>
      </Card>
      <ColdRouteDrawer routeId={editing} onClose={() => setEditing(null)} />
    </SimpleFrame>
  );
}
