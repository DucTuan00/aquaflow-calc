// C.6: mỗi khu vực một dòng (diện tích, lưu lượng, thiết bị); loại và thiết bị sửa trong drawer.
import { DeleteOutlined, EditOutlined, EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Dropdown, Space } from 'antd';
import { useState } from 'react';
import { newStormArea } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import { DEVICE_LABELS, type StormAreaRows } from '../../engine/sheets/c6Storm';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetLine, StormAreaKind } from '../../types/waterSystem';
import { FieldTable } from '../input-panel/FieldTable';
import { ROOF_TOTAL, STORM_KIND_LABELS, StormDrawer } from '../input-panel/StormDrawer';
import { FieldError } from '../input-panel/ValueEditor';
import { CellView } from '../result-panel/CellView';
import { LineTable } from '../result-panel/LineTable';
import { DropIcon } from '../simple/graphics';
import { CardTitle } from '../simple/Panel';
import { MissingList } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import { advancedRows } from './simpleView';

/** "1 phễu thu DN150 · 1 ống đứng DN110". */
function Devices({ area }: { area: StormAreaRows | undefined }) {
  if (!area || area.devices.length === 0) return <span className="route-summary">Chưa chọn thiết bị</span>;
  return (
    <span className="route-summary">
      {area.devices.map(({ device, count }, index) => (
        <span key={count.key} data-row={count.key}>
          {index > 0 && ' · '}
          {count.value === null ? '—' : formatValue(count.value, 0)} {DEVICE_LABELS[device.type].toLowerCase()} DN{device.dn}
          {device.type === 'horizontal' && ` dốc ${device.slope}%`}
        </span>
      ))}
    </span>
  );
}

function Flow({ row }: { row: CalcRow }) {
  return (
    <div data-row={row.key}>
      <span className="field-label">Lưu lượng</span>
      <span className="route-value">
        <strong>{row.value === null ? '—' : formatValue(row.value, 2)}</strong> l/s
      </span>
    </div>
  );
}

export function StormPage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c6;
  const { areas: results, roofTotal } = calculation.parts.storm;
  const areas = input.storm.areas;
  const hidden = advancedRows(calculation, 'c6');

  const add = (kind: StormAreaKind) => {
    const area = newStormArea(kind);
    update((draft) => void draft.storm.areas.push(area));
    setEditing(area.id);
  };
  const remove = (id: string, name: string) => {
    const trunks = areas.filter((area) => area.sourceId === id).map((area) => area.name);
    modal.confirm({
      title: `Xóa khu vực "${name}"?`,
      content: trunks.length > 0 ? `Trục gom "${trunks.join('", "')}" đang lấy lưu lượng khu vực này và sẽ phải chọn lại nguồn.` : undefined,
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () =>
        update((draft) => {
          draft.storm.areas = draft.storm.areas.filter((area) => area.id !== id);
          for (const area of draft.storm.areas) if (area.sourceId === id) area.sourceId = null;
        }),
    });
  };

  const areaRow = (line: SheetLine) => {
    const area = areas.find((item) => item.id === line.id)!;
    const source = area.kind === 'trunk' ? areas.find((item) => item.id === area.sourceId) : null;
    const { C, D, ZZ, H } = line.cells;
    return (
      <div key={line.row} className="route-row storm-row">
        <div className="route-main">
          <strong>{area.name}</strong>
          {area.kind === 'trunk' && <span className="route-summary">Gom từ {source?.name ?? '(chưa chọn khu vực)'}</span>}
          <Devices area={results.find((item) => item.id === area.id)} />
        </div>
        <div>
          {C && (
            <>
              <span className="field-label">Mặt bằng</span>
              <SimpleField row={C} />
            </>
          )}
        </div>
        <div>
          <span className="field-label">{ZZ ? 'Số tầng gom' : 'Tường'}</span>
          <SimpleField row={ZZ ?? D} />
        </div>
        <Flow row={H} />
        <Space.Compact className="route-actions">
          <Button size="small" icon={<EditOutlined />} aria-label={`Sửa khu vực ${area.name}`} onClick={() => setEditing(area.id)}>
            Sửa
          </Button>
          <Dropdown
            trigger={['click']}
            menu={{
              items: [{ key: 'remove', icon: <DeleteOutlined />, label: 'Xóa khu vực', danger: true }],
              onClick: () => remove(area.id, area.name),
            }}
          >
            <Button size="small" icon={<EllipsisOutlined />} aria-label={`Thao tác khác với khu vực ${area.name}`} />
          </Dropdown>
        </Space.Compact>
      </div>
    );
  };

  const q5 = hidden.find((row) => row.path === 'storm.q5');
  const factorLines = sheet.lines.filter((line) => line.kind === 'item' && line.cells.G);

  return (
    <SimpleFrame
      sheet={sheet}
      purpose="Tính nước mưa từng khu vực và số phễu, ống thoát cần có."
      onEdit={setEditing}
      advanced={
        <>
          {q5 ? (
            <FieldTable sections={[{ title: '', rows: [{ ...q5, label: 'Cường độ mưa q5 (dùng chung cho mọi khu vực)' }] }]} />
          ) : (
            <FieldError path="storm.q5" />
          )}
          <LineTable
            lines={factorLines}
            nameTitle="Khu vực"
            nameWidth={260}
            name={(line) => line.title}
            emptyText="Chưa có khu vực thu nước"
            columns={[{ title: 'Hệ số điều chỉnh k', width: 160, render: (line) => <CellView row={line.cells.G} compact plain /> }]}
          />
        </>
      }
    >
      <MissingList sheet="c6" />
      <Card
        size="small"
        className="input-card"
        title={<CardTitle icon={<DropIcon />}>Khu vực thu nước mưa</CardTitle>}
        extra={
          <Dropdown
            trigger={['click']}
            menu={{
              items: (Object.keys(STORM_KIND_LABELS) as StormAreaKind[]).map((key) => ({ key, label: STORM_KIND_LABELS[key] })),
              onClick: ({ key }) => add(key as StormAreaKind),
            }}
          >
            <Button size="small" icon={<PlusOutlined />}>
              Thêm khu vực
            </Button>
          </Dropdown>
        }
      >
        <div className="route-head storm-row">
          <span>Khu vực và thiết bị</span>
          <span>Mặt bằng</span>
          <span>Tường / số tầng gom</span>
          <span>Lưu lượng</span>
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
          if (line.kind === 'item') return areaRow(line);
          return (
            <div key={line.row} className="route-row storm-row route-total">
              <div className="route-main">
                <strong>Tổng mái</strong>
                <Devices area={roofTotal ?? undefined} />
              </div>
              <span />
              <span />
              <Flow row={line.cells.H} />
              <span className="route-actions">
                <Button size="small" icon={<EditOutlined />} aria-label="Sửa thiết bị tổng mái" onClick={() => setEditing(ROOF_TOTAL)}>
                  Sửa
                </Button>
              </span>
            </div>
          );
        })}
        {areas.length === 0 && <div className="list-empty">Chưa có khu vực thu nước</div>}
      </Card>
      <StormDrawer areaId={editing} onClose={() => setEditing(null)} />
    </SimpleFrame>
  );
}
