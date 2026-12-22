// C.6: diện tích thu nước (đầu vào), cường độ mưa và hệ số (hiệu chỉnh), lưu lượng và thiết bị (kết quả).
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Dropdown, Space, Typography } from 'antd';
import { useState } from 'react';
import { newStormArea } from '../../constants/defaults';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetLine, StormAreaKind, StormDevice } from '../../types/waterSystem';
import { FieldTable } from '../input-panel/FieldTable';
import { ROOF_TOTAL, STORM_KIND_LABELS, StormDrawer } from '../input-panel/StormDrawer';
import { FieldError } from '../input-panel/ValueEditor';
import { CellView } from '../result-panel/CellView';
import { LineTable } from '../result-panel/LineTable';
import { Block, RestoreButton, SheetFrame } from '../result-panel/SheetFrame';
import { deviceName } from '../../engine/sheets/c6Storm';

const TYPE_ORDER: StormDevice['type'][] = ['funnel', 'stack', 'horizontal'];
const keyOf = (device: StormDevice) => `${device.type}-${device.dn}-${device.type === 'horizontal' ? device.slope : 1}`;

export function StormPage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c6;
  const { areas: results, roofTotal } = calculation.parts.storm;
  const areas = input.storm.areas;
  const dataLines = sheet.lines.filter((line) => line.kind !== 'section');

  // Cột thiết bị theo loại rồi đường kính, gom từ mọi khu vực.
  const allResults = [...results, ...(roofTotal ? [roofTotal] : [])];
  const devices = new Map(allResults.flatMap((area) => area.devices.map((d) => [keyOf(d.device), d.device] as const)));
  const ordered = [...devices.values()].sort(
    (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.dn - b.dn || a.slope - b.slope,
  );
  const countOf = (line: SheetLine, key: string) => allResults.find((area) => area.id === line.id)?.devices.find((d) => keyOf(d.device) === key)?.count;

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

  const name = (line: SheetLine) => {
    if (line.kind === 'section') return line.title;
    if (line.kind === 'total') return <Typography.Text strong>Tổng mái</Typography.Text>;
    const area = areas.find((a) => a.id === line.id);
    const source = area?.kind === 'trunk' ? areas.find((a) => a.id === area.sourceId) : null;
    return (
      <>
        {line.title}
        {area?.kind === 'trunk' && (
          <Typography.Text type="secondary" className="unit-hint">
            Gom từ {source?.name ?? '(chưa chọn)'}
          </Typography.Text>
        )}
      </>
    );
  };

  const actions = {
    width: 100,
    render: (line: SheetLine) => {
      if (line.kind === 'total') {
        return <Button size="small" aria-label="Sửa thiết bị tổng mái" title="Chọn thiết bị tổng mái" icon={<EditOutlined />} onClick={() => setEditing(ROOF_TOTAL)} />;
      }
      return (
        <Space.Compact>
          <Button size="small" aria-label={`Sửa khu vực ${line.title}`} title="Sửa khu vực và thiết bị" icon={<EditOutlined />} onClick={() => setEditing(line.id)} />
          <Button size="small" danger aria-label={`Xóa khu vực ${line.title}`} title="Xóa khu vực" icon={<DeleteOutlined />} onClick={() => remove(line.id!, line.title)} />
        </Space.Compact>
      );
    },
  };

  // Cường độ mưa dùng chung cho mọi khu vực.
  const q5 = dataLines.find((line) => line.cells.F)?.cells.F;
  const factors = dataLines.filter((line) => line.kind === 'item' && line.cells.G).map((line): CalcRow => line.cells.G);

  return (
    <SheetFrame sheet={sheet}>
      <Block
        title="Thông số đầu vào: diện tích thu nước"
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
        <LineTable
          lines={sheet.lines}
          nameTitle="Diễn giải"
          nameWidth={260}
          name={name}
          actions={actions}
          emptyText="Chưa có khu vực thu nước"
          columns={[
            { title: 'Diện tích mặt bằng Af (m²)', width: 140, cell: 'C' },
            { title: 'Diện tích tường Aw (m²)', width: 140, cell: 'D' },
            { title: 'Số tầng gom (trục gom)', width: 120, cell: 'ZZ' },
          ]}
        />
      </Block>
      <Block title="Hiệu chỉnh / giả thiết" extra={<RestoreButton rows={[...(q5 ? [q5] : []), ...factors]} title="cường độ mưa và hệ số k" />}>
        {q5 && <FieldTable sections={[{ title: '', rows: [{ ...q5, label: 'Cường độ mưa q5 (dùng chung cho mọi khu vực)' }] }]} />}
        {!q5 && <FieldError path="storm.q5" />}
        <LineTable
          lines={dataLines.filter((line) => line.kind === 'item' && line.cells.G)}
          nameTitle="Khu vực"
          nameWidth={260}
          name={name}
          emptyText="Chưa có khu vực thu nước"
          columns={[{ title: 'Hệ số điều chỉnh k', width: 160, cell: 'G' }]}
        />
      </Block>
      <Block
        title="Kết quả: lưu lượng và số thiết bị tối thiểu"
        extra={
          <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(ROOF_TOTAL)}>
            Thiết bị tổng mái
          </Button>
        }
      >
        <LineTable
          lines={sheet.lines}
          nameTitle="Diễn giải"
          nameWidth={220}
          name={name}
          emptyText="Chưa có khu vực thu nước"
          columns={[
            { title: 'Tổng diện tích A∑ (m²)', width: 96, cell: 'E' },
            { title: 'q5 (l/s.ha)', width: 72, cell: 'F', view: { readOnly: true } },
            { title: 'Hệ số k', width: 62, cell: 'G', view: { readOnly: true } },
            { title: 'Lưu lượng Q (l/s)', width: 90, cell: 'H' },
            ...ordered.map((device) => ({
              title: deviceName(device),
              width: 92,
              render: (line: SheetLine) => {
                const count = countOf(line, keyOf(device));
                return count ? <CellView row={count} compact /> : <span className="empty-value">—</span>;
              },
            })),
          ]}
        />
        <Typography.Paragraph type="secondary" className="table-note">
          Số thiết bị = làm tròn lên của lưu lượng chia năng lực một thiết bị (C.0 Database). Chọn loại và đường kính bằng nút sửa khu vực.
        </Typography.Paragraph>
      </Block>
      <StormDrawer areaId={editing} onClose={() => setEditing(null)} />
    </SheetFrame>
  );
}
