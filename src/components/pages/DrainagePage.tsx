// C.5: mỗi trục một dòng (thiết bị, chiều dài, cỡ ống); thiết bị sửa trong drawer.
import { DeleteOutlined, EditOutlined, EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Dropdown, Space } from 'antd';
import { useState } from 'react';
import { newDrainGroup } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import { DRAIN_GROUP_TYPES } from '../../engine/sheets/c5Drainage';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, DrainGroup, DrainGroupType, SheetLine } from '../../types/waterSystem';
import { DrainGroupDrawer } from '../input-panel/DrainGroupDrawer';
import { CellView } from '../result-panel/CellView';
import { LineTable } from '../result-panel/LineTable';
import { StatusTag } from '../result-panel/StatusTag';
import { DropIcon } from '../simple/graphics';
import { CardTitle } from '../simple/Panel';
import { MissingList, Verdict } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import { advancedRows, simpleInputs } from './simpleView';

/** Cỡ ống và kết luận; tải vượt bảng 7-5 thì chọn cỡ ngay tại dòng. */
function Size({ size, load, manual }: { size: CalcRow; load: CalcRow; manual: boolean }) {
  const stuck = size.value === null && typeof load.value === 'number' && load.value > 0;
  return (
    <div className="route-speed" data-row={manual ? undefined : size.key}>
      <span className="field-label">Cỡ ống</span>
      {manual ? <SimpleField row={size} /> : <strong>{size.value === null ? '—' : `D${formatValue(size.value, 0)}`}</strong>}
      <Verdict row={size} fail="Sức tải của cỡ đã chọn không đủ" />
      {stuck && (
        <span className="verdict">
          <StatusTag status="check" />
          <span className="verdict-reason">Tải vượt bảng 7-5: tách trục hoặc chọn cỡ tay</span>
        </span>
      )}
    </div>
  );
}

export function DrainagePage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c5;
  const groups = input.drainage.groups;
  const totals = sheet.lines.filter((line) => line.kind === 'total');
  const inputs = new Set(simpleInputs(calculation, 'c5'));
  const hiddenKeys = new Set(advancedRows(calculation, 'c5').map((row) => row.key));

  const add = (type: DrainGroupType) => {
    const group = newDrainGroup(type);
    update((draft) => void draft.drainage.groups.push(group));
    setEditing(group.id);
  };
  const remove = (id: string, name: string) =>
    modal.confirm({
      title: `Xóa trục thoát "${name}"?`,
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () =>
        update((draft) => {
          draft.drainage.groups = draft.drainage.groups.filter((group) => group.id !== id);
        }),
    });

  /** "Ống đứng · 39 xí bệt · 26 tiểu"; bỏ loại bằng 0. */
  const summary = (group: DrainGroup) => {
    const items = sheet.lines
      .filter((line) => line.id === group.id && line.kind === 'item')
      .flatMap((line) => {
        const count = line.cells.D.value;
        return typeof count === 'number' && count > 0 ? [`${formatValue(count, 0)} ${line.title.toLowerCase()}`] : [];
      });
    return [DRAIN_GROUP_TYPES[group.type], ...(items.length > 0 ? items : ['chưa có thiết bị'])].join(' · ');
  };

  /** Ô chuyên sâu của một trục; ô đã đưa ra phần Nhập thì không hiện lại. */
  const advancedCell = (column: string) => ({
    render: (line: SheetLine) => {
      const row = line.cells[column];
      return row && hiddenKeys.has(row.key) ? <CellView row={row} compact plain /> : null;
    },
  });

  return (
    <SimpleFrame
      sheet={sheet}
      purpose="Chọn cỡ ống thoát và ống thông hơi cho từng trục."
      onEdit={setEditing}
      advanced={
        <LineTable
          lines={totals}
          nameTitle="Trục thoát"
          nameWidth={260}
          emptyText="Chưa có trục thoát"
          name={(line) => groups.find((group) => group.id === line.id)?.name ?? line.title}
          columns={[
            { title: 'Hệ số nhân đương lượng', width: 140, ...advancedCell('E') },
            { title: 'Vật liệu ống', width: 150, ...advancedCell('H') },
            { title: 'Áp lực PN (bar)', width: 120, ...advancedCell('J') },
            { title: 'Cỡ ống: tự chọn / chọn tay', width: 170, ...advancedCell('I') },
          ]}
        />
      }
    >
      <MissingList sheet="c5" />
      <Card
        size="small"
        className="input-card"
        title={<CardTitle icon={<DropIcon />}>Các trục thoát</CardTitle>}
        extra={
          <Dropdown
            trigger={['click']}
            menu={{
              items: (Object.keys(DRAIN_GROUP_TYPES) as DrainGroupType[]).map((key) => ({ key, label: DRAIN_GROUP_TYPES[key] })),
              onClick: ({ key }) => add(key as DrainGroupType),
            }}
          >
            <Button size="small" icon={<PlusOutlined />}>
              Thêm trục
            </Button>
          </Dropdown>
        }
      >
        <div className="route-head drain-row">
          <span>Trục và thiết bị</span>
          <span>Chiều dài</span>
          <span>Cỡ ống</span>
          <span />
        </div>
        {totals.map((line) => {
          const group = groups.find((item) => item.id === line.id)!;
          return (
            <div key={line.row} className="route-row drain-row">
              <div className="route-main">
                <strong>{group.name}</strong>
                <span className="route-summary">{summary(group)}</span>
              </div>
              <div>
                <span className="field-label">Chiều dài</span>
                <SimpleField row={line.cells.G} />
              </div>
              <Size size={line.cells.I} load={line.cells.F} manual={inputs.has(line.cells.I)} />
              <Space.Compact className="route-actions">
                <Button size="small" icon={<EditOutlined />} aria-label={`Sửa trục ${group.name}`} onClick={() => setEditing(group.id)}>
                  Sửa
                </Button>
                <Dropdown
                  trigger={['click']}
                  menu={{
                    items: [{ key: 'remove', icon: <DeleteOutlined />, label: 'Xóa trục', danger: true }],
                    onClick: () => remove(group.id, group.name),
                  }}
                >
                  <Button size="small" icon={<EllipsisOutlined />} aria-label={`Thao tác khác với trục ${group.name}`} />
                </Dropdown>
              </Space.Compact>
            </div>
          );
        })}
        {totals.length === 0 && <div className="list-empty">Chưa có trục thoát</div>}
      </Card>
      <DrainGroupDrawer groupId={editing} onClose={() => setEditing(null)} />
    </SimpleFrame>
  );
}
