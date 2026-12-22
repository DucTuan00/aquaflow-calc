// C.5: thiết bị và chiều dài (đầu vào), hệ số/vật liệu/PN (hiệu chỉnh), đường kính và sức tải (kết quả).
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Dropdown, Space, Tag, Typography } from 'antd';
import { useState } from 'react';
import { newDrainGroup } from '../../constants/defaults';
import { MIN_STACK_SIZE } from '../../engine/lookupTables';
import { DRAIN_GROUP_TYPES } from '../../engine/sheets/c5Drainage';
import { useProject } from '../../state/ProjectContext';
import type { DrainGroupType, SheetLine } from '../../types/waterSystem';
import { DrainGroupDrawer } from '../input-panel/DrainGroupDrawer';
import { CellView } from '../result-panel/CellView';
import { LineTable } from '../result-panel/LineTable';
import { Block, RestoreButton, SheetFrame } from '../result-panel/SheetFrame';
import { StatusTag } from '../result-panel/StatusTag';

export function DrainagePage() {
  const { input, calculation, update } = useProject();
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const sheet = calculation.sheets.c5;
  const groups = input.drainage.groups;
  const totals = sheet.lines.filter((line) => line.kind === 'total');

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

  const groupName = (line: SheetLine) => {
    const group = groups.find((g) => g.id === line.id);
    return group ? (
      <>
        <Typography.Text>{group.name}</Typography.Text>
        <Tag className="tag-total">{DRAIN_GROUP_TYPES[group.type]}</Tag>
      </>
    ) : (
      line.title
    );
  };

  /** Tổng đương lượng của từng loại thiết bị trong một trục. */
  const byDevice = (line: SheetLine) => (
    <div className="device-totals">
      {sheet.lines
        .filter((item) => item.id === line.id && item.kind === 'item')
        .map((item) => (
          <div key={item.row}>
            <span>{item.title}</span>
            <CellView row={item.cells.F} compact />
          </div>
        ))}
    </div>
  );

  return (
    <SheetFrame sheet={sheet}>
      <Block
        title="Thông số đầu vào: thiết bị và chiều dài từng trục"
        extra={
          <Dropdown
            trigger={['click']}
            menu={{
              items: (Object.keys(DRAIN_GROUP_TYPES) as DrainGroupType[]).map((key) => ({ key, label: DRAIN_GROUP_TYPES[key] })),
              onClick: ({ key }) => add(key as DrainGroupType),
            }}
          >
            <Button size="small" icon={<PlusOutlined />}>
              Thêm trục thoát
            </Button>
          </Dropdown>
        }
      >
        <LineTable
          lines={sheet.lines}
          nameTitle="Trục thoát / thiết bị"
          nameWidth={260}
          emptyText="Chưa có trục thoát"
          name={(line) => {
            if (line.kind === 'item') return <span className="indent">{line.title}</span>;
            if (line.kind === 'total') return <Typography.Text type="secondary">Chiều dài ống của trục</Typography.Text>;
            const group = groups.find((g) => g.id === line.id);
            if (!group) return line.title;
            return (
              <Space wrap>
                <Typography.Text strong>{group.name}</Typography.Text>
                <Tag>{DRAIN_GROUP_TYPES[group.type]}</Tag>
                <Button size="small" icon={<EditOutlined />} aria-label={`Sửa trục ${group.name}`} onClick={() => setEditing(group.id)}>
                  Sửa trục
                </Button>
                <Button size="small" danger icon={<DeleteOutlined />} aria-label={`Xóa trục ${group.name}`} onClick={() => remove(group.id, group.name)}>
                  Xóa
                </Button>
              </Space>
            );
          }}
          columns={[
            { title: 'Số lượng (cái)', width: 150, cell: 'D', view: { showSource: true } },
            {
              title: 'Đương lượng mỗi thiết bị',
              width: 130,
              render: (line) => (line.kind === 'item' ? <CellView row={line.cells.E} compact /> : null),
            },
            { title: 'Chiều dài L (m)', width: 130, cell: 'G' },
          ]}
        />
      </Block>
      <Block
        title="Hiệu chỉnh / giả thiết"
        extra={<RestoreButton rows={totals.flatMap((line) => [line.cells.E, line.cells.H, line.cells.J, line.cells.I])} title="hệ số, vật liệu, PN và cỡ ống của C.5" />}
      >
        <LineTable
          lines={totals}
          nameTitle="Trục thoát"
          nameWidth={300}
          emptyText="Chưa có trục thoát"
          name={groupName}
          columns={[
            { title: 'Hệ số nhân tổng đương lượng', width: 150, cell: 'E' },
            { title: 'Vật liệu ống', width: 150, cell: 'H' },
            { title: 'Áp lực PN (bar)', width: 120, cell: 'J' },
          ]}
        />
      </Block>
      <Block title="Kết quả: tổng đương lượng, đường kính và sức tải">
        <LineTable
          lines={totals}
          nameTitle="Trục thoát"
          nameWidth={220}
          emptyText="Chưa có trục thoát"
          name={groupName}
          columns={[
            { title: 'Theo thiết bị', width: 190, render: byDevice, align: 'left' },
            { title: 'Tổng đương lượng ∑N', width: 96, cell: 'F' },
            { title: 'D ngoài (mm): tự chọn / nhập tay', width: 138, cell: 'I' },
            { title: 'Sức tải cho phép', width: 90, cell: 'L' },
            {
              title: 'Kiểm tra sức tải',
              width: 130,
              align: 'center',
              render: (line) => {
                const row = line.cells.I;
                const status = row.status ?? (row.value === null && row.reason ? 'check' : null);
                return status ? <StatusTag status={status} reason={row.reason} /> : '—';
              },
            },
            { title: 'Ống chọn', width: 150, cell: 'K', align: 'left' },
          ]}
        />
        <Typography.Paragraph type="secondary" className="table-note">
          Đường kính tự chọn là cỡ nhỏ nhất của bảng 7-5 có sức tải lớn hơn hoặc bằng tổng đương lượng, theo đúng loại ống của trục.
          Ống đứng không nhỏ hơn D{MIN_STACK_SIZE.blackWater} (trục có xí hoặc tiểu) hoặc D{MIN_STACK_SIZE.greyWater} (trục còn lại).
        </Typography.Paragraph>
      </Block>
      <DrainGroupDrawer groupId={editing} onClose={() => setEditing(null)} />
    </SheetFrame>
  );
}
