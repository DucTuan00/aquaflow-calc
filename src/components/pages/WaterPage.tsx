// C.1: bảng khu vực dùng nước, hệ số hiệu chỉnh và lưu lượng tổng hợp.
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Input, Radio, Select, Space, Table, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { newArea } from '../../constants/defaults';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetLine, WaterArea } from '../../types/waterSystem';
import { FieldTable } from '../input-panel/FieldTable';
import { FieldError } from '../input-panel/ValueEditor';
import { CellView } from '../result-panel/CellView';
import { Block, RestoreButton, SheetFrame } from '../result-panel/SheetFrame';

interface AreaItem {
  area: WaterArea;
  index: number;
  line: SheetLine | undefined;
}

function AreaTable({ category }: { category: WaterArea['category'] }) {
  const { input, calculation, setValue, update } = useProject();
  const { modal } = App.useApp();
  const sheet = calculation.sheets.c1;
  const items: AreaItem[] = input.water.areas
    .map((area, index) => ({ area, index, line: sheet.lines.find((line) => line.id === area.id) }))
    .filter((item) => item.area.category === category);

  const header = sheet.lines.find(
    (line) => line.kind === 'section' && line.title === (category === 'domestic' ? 'Nước sinh hoạt' : 'Cấp nước kỹ thuật'),
  );
  const domestic = category === 'domestic';

  const cell = (item: AreaItem, column: string) => {
    const row = item.line?.cells[column];
    return row ? <CellView row={row} compact /> : <span className="empty-value">—</span>;
  };

  const remove = (item: AreaItem) =>
    modal.confirm({
      title: `Xóa khu vực "${item.area.name}"?`,
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () =>
        update((draft) => {
          draft.water.areas.splice(item.index, 1);
        }),
    });

  const setResidential = (index: number) =>
    update((draft) => {
      draft.water.areas.forEach((area, i) => {
        area.isResidential = i === index;
      });
    });

  const columns: ColumnsType<AreaItem> = [
    {
      title: 'Khu vực / chú thích',
      width: 172,
      fixed: 'left',
      render: (_, { area, index }) => (
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Input aria-label="Tên khu vực" size="small" value={area.name} onChange={(e) => setValue(`water.areas.${index}.name`, e.target.value)} />
          <Input
            aria-label={`Chú thích - ${area.name}`}
            size="small"
            placeholder="Chú thích"
            value={area.note}
            onChange={(e) => setValue(`water.areas.${index}.note`, e.target.value)}
          />
          <FieldError path={`water.areas.${index}.isResidential`} />
        </Space>
      ),
    },
    {
      title: 'Cách tính',
      width: 150,
      render: (_, { area, index }) => (
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Select
            aria-label={`Cách tính - ${area.name}`}
            size="small"
            style={{ width: '100%' }}
            value={area.method}
            options={[
              { value: 'person', label: 'Theo số người' },
              { value: 'area', label: 'Theo diện tích' },
            ]}
            onChange={(value) => setValue(`water.areas.${index}.method`, value)}
          />
          {area.method === 'person' && (
            <Select
              aria-label={`Cách nhập số người - ${area.name}`}
              size="small"
              style={{ width: '100%' }}
              value={area.peopleMode}
              options={[
                { value: 'direct', label: 'Nhập số người' },
                { value: 'byUnit', label: 'Theo số phòng/căn' },
              ]}
              onChange={(value) => setValue(`water.areas.${index}.peopleMode`, value)}
            />
          )}
        </Space>
      ),
    },
    { title: 'Diện tích sàn (m²)', width: 90, render: (_, item) => cell(item, 'C') },
    ...(domestic
      ? ([
          { title: 'Số phòng / căn', width: 88, render: (_, item) => cell(item, 'D') },
          { title: 'Người / phòng', width: 88, render: (_, item) => cell(item, 'E') },
          { title: 'Số người', width: 88, render: (_, item) => cell(item, 'G') },
        ] as ColumnsType<AreaItem>)
      : []),
    {
      title: 'Mức tiêu thụ qic',
      width: 104,
      render: (_, item) => (
        <>
          {cell(item, 'H')}
          <Typography.Text type="secondary" className="unit-hint">
            {item.line?.cells.H?.unit}
          </Typography.Text>
        </>
      ),
    },
    { title: 'Số ca (mặc định 1)', width: 72, render: (_, item) => cell(item, 'I') },
    { title: 'Nước cấp (m³/ngày)', width: 88, align: 'right', render: (_, item) => cell(item, 'J') },
    ...(domestic
      ? ([
          { title: 'Nước thải (m³/ngày)', width: 88, align: 'right', render: (_, item) => cell(item, 'K') },
          {
            title: 'Khu căn hộ',
            width: 60,
            align: 'center',
            render: (_, { area, index }) => (
              <Tooltip title={area.method === 'person' ? 'Nguồn định mức cho C.4 và số người cho C.8' : 'Chỉ chọn được khu tính theo số người'}>
                <Radio
                  aria-label={`Khu căn hộ - ${area.name}`}
                  checked={area.isResidential}
                  disabled={area.method !== 'person'}
                  onChange={() => setResidential(index)}
                />
              </Tooltip>
            ),
          },
        ] as ColumnsType<AreaItem>)
      : []),
    {
      title: '',
      width: 40,
      fixed: 'right',
      render: (_, item) => (
        <Button type="text" size="small" danger aria-label={`Xóa khu vực ${item.area.name}`} icon={<DeleteOutlined />} onClick={() => remove(item)} />
      ),
    },
  ];

  const totals = (['G', 'J', 'K'] as const)
    .map((column) => header?.cells[column])
    .filter((row): row is CalcRow => Boolean(row));

  return (
    <>
      <Typography.Title level={5} className="table-title">
        {domestic ? 'Nước sinh hoạt' : 'Cấp nước kỹ thuật'}
      </Typography.Title>
      <Table<AreaItem>
        size="small"
        bordered
        pagination={false}
        rowKey={(item) => item.area.id}
        columns={columns}
        dataSource={items}
        tableLayout="fixed"
        scroll={{ x: domestic ? 1120 : 800 }}
        locale={{ emptyText: 'Chưa có khu vực' }}
      />
      <Space wrap className="table-footer">
        <Button size="small" icon={<PlusOutlined />} onClick={() => update((draft) => void draft.water.areas.push(newArea(category)))}>
          {domestic ? 'Thêm khu vực sinh hoạt' : 'Thêm nhu cầu kỹ thuật'}
        </Button>
        {totals.map((row) => (
          <span key={row.key} className="total-item">
            {row.label}: <CellView row={row} readOnly /> {row.unit}
          </span>
        ))}
      </Space>
    </>
  );
}

export function WaterPage() {
  const { calculation } = useProject();
  const sheet = calculation.sheets.c1;
  const { water } = calculation.parts;
  const adjust = sheet.rows.filter((row) => row.path?.startsWith('water.') && row.role === 'default' && !row.overridable);
  const flows = sheet.lines.filter((line) => line.cells.J && line.cells.K && line.kind === 'total');

  return (
    <SheetFrame sheet={sheet}>
      <Block title="Thông số đầu vào">
        <FieldError path="water.areas" />
        <AreaTable category="domestic" />
        <AreaTable category="technical" />
      </Block>
      <Block title="Hiệu chỉnh / giả thiết" extra={<RestoreButton rows={adjust} title="hệ số của C.1" />}>
        <FieldTable sections={[{ title: '', rows: adjust }]} />
      </Block>
      <Block title="Kết quả" extra={<RestoreButton rows={[water.J22]} title="hệ số βmax" />}>
        <FieldTable sections={[{ title: 'Hệ số dùng nước giờ lớn nhất', rows: [water.J22, water.J20] }]} />
        <Table<SheetLine>
          className="flow-table"
          size="small"
          bordered
          pagination={false}
          rowKey="row"
          dataSource={flows}
          scroll={{ x: 560 }}
          columns={[
            { title: 'Hạng mục', dataIndex: 'title' },
            { title: 'Nước cấp', width: 170, align: 'right', render: (_, line) => <CellView row={line.cells.J} readOnly /> },
            { title: 'Nước thải', width: 170, align: 'right', render: (_, line) => <CellView row={line.cells.K} readOnly /> },
            { title: 'Đơn vị', width: 90, render: (_, line) => line.cells.J.unit },
          ]}
        />
      </Block>
    </SheetFrame>
  );
}
