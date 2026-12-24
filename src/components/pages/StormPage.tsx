// C.6: mỗi khu vực một dòng (diện tích, lưu lượng, ống & phễu cần có); loại và thiết bị sửa trong drawer.
import { DeleteOutlined, EditOutlined, EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Dropdown, Flex, Select, Space } from 'antd';
import { useState } from 'react';
import { newStormArea } from '../../constants/defaults';
import { STORM_DN_OPTIONS, stormCapacity } from '../../engine/lookupTables';
import { formatValue } from '../../engine/rows';
import { DEVICE_LABELS, type StormAreaRows } from '../../engine/sheets/c6Storm';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetLine, StormAreaKind, StormDevice } from '../../types/waterSystem';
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

/** Danh sách kết quả: "1 ống đứng DN100", "1 phễu thu DN150". */
function Devices({ area }: { area: StormAreaRows | undefined }) {
  if (!area || area.devices.length === 0) return <span className="route-summary">Chưa chọn thiết bị</span>;
  return (
    <div className="storm-devices">
      {area.devices.map(({ device, count }) => (
        <span key={count.key} data-row={count.key} className="storm-device-chip">
          <strong>{count.value === null ? '—' : formatValue(count.value, 0)}</strong>{' '}
          {DEVICE_LABELS[device.type].toLowerCase()} DN{device.dn}
          {device.type === 'horizontal' && ` (${device.slope}%)`}
        </span>
      ))}
    </div>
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

function dnOptions(device: StormDevice) {
  return STORM_DN_OPTIONS.flatMap((dn) => {
    const cap = stormCapacity(device.type, dn, device.slope);
    return cap === null ? [] : [{ value: dn, label: `DN${dn} (${formatValue(cap, cap % 1 === 0 ? 0 : 1)} l/s)` }];
  });
}

/** Bộ chọn nhanh đường kính ống/phễu ngay trong Hiệu chỉnh chuyên sâu. */
function DeviceSelectors({
  devices,
  path,
  name,
  onEdit,
}: {
  devices: StormDevice[];
  path: string;
  name: string;
  onEdit: () => void;
}) {
  const { setValue } = useProject();
  const updateAt = (index: number, next: Partial<StormDevice>) => {
    const device = { ...devices[index], ...next };
    setValue(
      path,
      devices.map((item, i) => (i === index ? device : item)),
    );
  };
  return (
    <Flex gap={8} wrap align="center">
      {devices.map((device, index) => (
        <Flex key={`${device.type}-${device.dn}-${device.slope}-${index}`} gap={4} align="center">
          <span className="route-summary">{DEVICE_LABELS[device.type]}</span>
          <Select
            size="small"
            aria-label={`${DEVICE_LABELS[device.type]} - ${name}`}
            style={{ width: 145 }}
            value={device.dn}
            options={dnOptions(device)}
            onChange={(dn) => updateAt(index, { dn })}
          />
          {device.type === 'horizontal' && (
            <Select
              size="small"
              aria-label={`Độ dốc ${DEVICE_LABELS[device.type]} - ${name}`}
              style={{ width: 76 }}
              value={device.slope}
              options={[
                { value: 1, label: '1%' },
                { value: 2, label: '2%' },
              ]}
              onChange={(slope) => updateAt(index, { slope })}
            />
          )}
        </Flex>
      ))}
      <Button size="small" type="link" icon={<EditOutlined />} onClick={onEdit}>
        Sửa
      </Button>
    </Flex>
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
        <div>
          <span className="field-label">Ống &amp; phễu cần có</span>
          <Devices area={results.find((item) => item.id === area.id)} />
        </div>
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
  const advancedLines = sheet.lines.filter((line) => line.kind === 'item' || line.kind === 'total');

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
            lines={advancedLines}
            nameTitle="Khu vực"
            nameWidth={220}
            name={(line) => (line.kind === 'total' ? 'Tổng mái' : line.title)}
            emptyText="Chưa có khu vực thu nước"
            columns={[
              {
                title: 'Hệ số điều chỉnh k',
                width: 150,
                render: (line) => (line.cells.G ? <CellView row={line.cells.G} compact plain /> : '—'),
              },
              {
                title: 'Đường kính ống & phễu',
                width: 420,
                render: (line) => {
                  if (line.id === ROOF_TOTAL) {
                    return (
                      <DeviceSelectors
                        devices={input.storm.roofTotalDevices}
                        path="storm.roofTotalDevices"
                        name="Tổng mái"
                        onEdit={() => setEditing(ROOF_TOTAL)}
                      />
                    );
                  }
                  const index = areas.findIndex((area) => area.id === line.id);
                  if (index < 0) return null;
                  return (
                    <DeviceSelectors
                      devices={areas[index].devices}
                      path={`storm.areas.${index}.devices`}
                      name={areas[index].name}
                      onEdit={() => setEditing(areas[index].id)}
                    />
                  );
                },
              },
            ]}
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
          <span>Khu vực</span>
          <span>Mặt bằng</span>
          <span>Tường / số tầng gom</span>
          <span>Lưu lượng</span>
          <span>Ống &amp; phễu cần có</span>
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
              </div>
              <span />
              <span />
              <Flow row={line.cells.H} />
              <div>
                <span className="field-label">Ống &amp; phễu cần có</span>
                <Devices area={roofTotal ?? undefined} />
              </div>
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
