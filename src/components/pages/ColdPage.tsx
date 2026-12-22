// C.4: thiết bị theo tuyến (đầu vào), vật liệu và trị số a (hiệu chỉnh), thủy lực (kết quả).
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Dropdown, Space, Tag, Tooltip, Typography } from 'antd';
import { useState } from 'react';
import { FIXTURE_LABELS, FIXTURES, newRoute } from '../../constants/defaults';
import { SUPPLY_EQUIVALENTS } from '../../engine/lookupTables';
import { C4_COLUMNS, ROUTE_SECTIONS } from '../../engine/sheets/c4Cold';
import { useProject } from '../../state/ProjectContext';
import type { ProjectInput, RouteType, SheetLine } from '../../types/waterSystem';
import { ColdRouteDrawer } from '../input-panel/ColdRouteDrawer';
import { asLinked, FieldTable } from '../input-panel/FieldTable';
import { LineTable } from '../result-panel/LineTable';
import { Block, RestoreButton, SheetFrame } from '../result-panel/SheetFrame';

/** Nơi đang dùng một tuyến (để cảnh báo trước khi xóa). */
function usesOf(input: ProjectInput, id: string): string[] {
  return [
    ...input.cold.routes.filter((r) => r.components.some((c) => c.routeId === id)).map((r) => `Tuyến "${r.name}"`),
    ...input.drainage.groups.filter((g) => g.items.some((i) => i.countSource === id)).map((g) => `C.5 "${g.name}"`),
    ...(input.pump.booster.sourceRouteId === id ? ['C.3 bơm tăng áp'] : []),
  ];
}

export function ColdPage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c4;
  const routes = input.cold.routes;
  const total = sheet.lines.find((line) => line.id === 'TOTAL')!;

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

  const name = (line: SheetLine) => {
    if (line.kind === 'section') return line.title;
    const route = routes.find((r) => r.id === line.id);
    return (
      <>
        <Typography.Text strong={line.kind === 'total'}>{line.title}</Typography.Text>
        {route?.includeInTotal && (
          <Tooltip title="Được cộng vào dòng Tổng số thiết bị">
            <Tag className="tag-total">Cộng tổng</Tag>
          </Tooltip>
        )}
      </>
    );
  };

  const actions = {
    width: 132,
    render: (line: SheetLine) => {
      const index = routes.findIndex((r) => r.id === line.id);
      if (index < 0) return null;
      const label = routes[index].name;
      return (
        <Space.Compact>
          <Button size="small" aria-label={`Sửa tuyến ${label}`} title="Sửa thành phần tuyến" icon={<EditOutlined />} onClick={() => setEditing(line.id)} />
          <Button size="small" aria-label={`Đưa tuyến ${label} lên`} title="Đưa lên" icon={<ArrowUpOutlined />} disabled={index === 0 || refers(index, index - 1)} onClick={() => move(index, -1)} />
          <Button size="small" aria-label={`Đưa tuyến ${label} xuống`} title="Đưa xuống" icon={<ArrowDownOutlined />} disabled={index === routes.length - 1 || refers(index + 1, index)} onClick={() => move(index, 1)} />
          <Button size="small" danger aria-label={`Xóa tuyến ${label}`} title="Xóa tuyến" icon={<DeleteOutlined />} onClick={() => remove(index)} />
        </Space.Compact>
      );
    },
  };

  const dataLines = sheet.lines.filter((line) => line.kind !== 'section');
  const adjustRows = dataLines.flatMap((line) => [line.cells.S, line.cells.U, line.cells.T]);
  // Trị số a dùng chung cho mọi tuyến: chỉnh ở một chỗ, lấy từ dòng tổng.
  const aRow = { ...total.cells.N, label: 'Trị số a (dùng chung cho mọi tuyến)' };

  return (
    <SheetFrame sheet={sheet}>
      <Block
        title="Thông số đầu vào: số thiết bị theo tuyến"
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
        <FieldTable sections={[{ title: '', rows: [asLinked(calculation.parts.water.residentialRate)] }]} />
        <Typography.Paragraph type="secondary" className="table-note">
          Số trong ngoặc là đương lượng của thiết bị. Ô thiết bị để trống được tính là 0. Tuyến ghép từ tuyến khác có ô số lượng tự cộng; chỉnh thành phần bằng nút sửa.
        </Typography.Paragraph>
        <LineTable
          lines={sheet.lines}
          nameTitle="Vùng cấp / tuyến"
          name={name}
          actions={actions}
          columns={FIXTURES.map((fixture) => ({
            title: `${FIXTURE_LABELS[fixture]} (${SUPPLY_EQUIVALENTS[fixture].toLocaleString('vi-VN')})`,
            width: 92,
            cell: C4_COLUMNS[fixture],
          }))}
        />
      </Block>
      <Block title="Hiệu chỉnh / giả thiết" extra={<RestoreButton rows={[aRow, ...adjustRows]} title="vật liệu, PN, cỡ ống và trị số a của C.4" />}>
        <FieldTable sections={[{ title: '', rows: [aRow] }]} />
        <LineTable
          lines={sheet.lines}
          nameTitle="Vùng cấp / tuyến"
          name={name}
          columns={[
            { title: 'Vật liệu ống', width: 140, cell: 'S' },
            { title: 'Áp lực PN', width: 140, cell: 'U' },
          ]}
        />
      </Block>
      <Block title="Kết quả: thủy lực theo tuyến">
        <LineTable
          lines={sheet.lines}
          nameTitle="Vùng cấp / tuyến"
          nameWidth={220}
          name={name}
          columns={[
            { title: 'Đương lượng N', width: 82, cell: 'L' },
            { title: 'Trị số a', width: 60, cell: 'N', view: { readOnly: true } },
            { title: 'Hệ số K', width: 66, cell: 'O' },
            { title: 'Lưu lượng q (l/s)', width: 80, cell: 'P' },
            { title: 'D ngoài (mm): tự chọn / nhập tay', width: 138, cell: 'T' },
            { title: 'D trong d (mm)', width: 72, cell: 'Q' },
            { title: 'Vận tốc v (m/s)', width: 112, cell: 'R', view: { showStatus: true } },
            { title: 'Ống chọn', width: 150, cell: 'V', align: 'left' },
          ]}
        />
        <Typography.Paragraph type="secondary" className="table-note">
          Kiểm tra vận tốc đạt khi 1,0 ≤ v ≤ 2,0 m/s; cỡ tự chọn ưu tiên 1,5–2,0 m/s.
        </Typography.Paragraph>
      </Block>
      <ColdRouteDrawer routeId={editing} onClose={() => setEditing(null)} />
    </SheetFrame>
  );
}
