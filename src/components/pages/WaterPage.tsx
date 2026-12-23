// C.1: mỗi khu vực một dòng nhập, kết quả nước cấp và nước thải; phần còn lại ở chuyên sâu.
import { DeleteOutlined, HomeFilled, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Flex, Input, Radio, Select, Table, Tooltip, Typography } from 'antd';
import { newArea } from '../../constants/defaults';
import { formatValue } from '../../engine/rows';
import { useProject } from '../../state/ProjectContext';
import type { SheetLine, WaterArea } from '../../types/waterSystem';
import { FieldTable } from '../input-panel/FieldTable';
import { FieldError } from '../input-panel/ValueEditor';
import { DropIcon, WaveIcon } from '../simple/graphics';
import { CardTitle } from '../simple/Panel';
import { Metric, MissingList, ResultCard } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import { advancedRows, simpleInputs, waterFlows } from './simpleView';

const CATEGORIES = [
  ['domestic', 'Nước sinh hoạt', 'Thêm khu vực sinh hoạt', 'blue', <DropIcon />],
  ['technical', 'Nước kỹ thuật (tưới cây, rửa sàn…)', 'Thêm nhu cầu kỹ thuật', 'green', <WaveIcon />],
] as const;

function AreaRow({ area, index, line }: { area: WaterArea; index: number; line: SheetLine }) {
  const { calculation, setValue, update } = useProject();
  const { modal } = App.useApp();
  const inputs = simpleInputs(calculation, 'c1');
  const field = (column: string, label: string, unit?: string) => {
    const row = line.cells[column];
    return row && inputs.includes(row) ? <SimpleField row={row} label={label} unit={unit} /> : null;
  };
  const water = line.cells.J;

  const remove = () =>
    modal.confirm({
      title: `Xóa khu vực "${area.name}"?`,
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: () =>
        update((draft) => {
          draft.water.areas.splice(index, 1);
        }),
    });

  return (
    <div className="area-row">
      <div className="field area-name">
        <div className="field-label">Khu vực</div>
        <Input aria-label="Tên khu vực" title={area.name} value={area.name} onChange={(e) => setValue(`water.areas.${index}.name`, e.target.value)} />
      </div>
      <div className="field area-method">
        <div className="field-label">Tính theo</div>
        <Select
          aria-label={`Cách tính - ${area.name}`}
          style={{ width: '100%' }}
          value={area.method}
          options={[
            { value: 'person', label: 'Số người' },
            { value: 'area', label: 'Diện tích' },
          ]}
          onChange={(value) => setValue(`water.areas.${index}.method`, value)}
        />
      </div>
      <div className="area-amount">
        {field('C', 'Diện tích')}
        {field('D', 'Số phòng/căn')}
        {field('E', 'Người/phòng')}
        {field('G', 'Số người')}
      </div>
      <div className="area-rate">{field('H', 'Định mức')}</div>
      <div className="area-shift">{field('I', 'Số ca', '')}</div>
      <div className="area-end">
        <div className="area-result" data-row={water.key}>
          <div className="field-label">Nước dùng</div>
          <div className="area-water">
            {water.value === null ? <span className="metric-empty">—</span> : <strong>{formatValue(water.value, water.digits)}</strong>} m³/ngày
          </div>
        </div>
        <Button type="text" danger aria-label={`Xóa khu vực ${area.name}`} icon={<DeleteOutlined />} onClick={remove} />
      </div>
    </div>
  );
}

function AreaList() {
  const { input, calculation, update } = useProject();
  const { lines } = calculation.sheets.c1;
  return (
    <>
      {CATEGORIES.map(([category, title, add, tone, icon]) => (
        <Card key={category} size="small" className={`input-card tone-${tone}`} title={<CardTitle icon={icon}>{title}</CardTitle>}>
          <div className="area-list">
            <div className="area-row area-head" aria-hidden="true">
              <span className="area-name">Khu vực</span>
              <span className="area-method">Tính theo</span>
              <span className="area-amount">Số lượng</span>
              <span className="area-rate">Định mức</span>
              <span className="area-shift">Số ca</span>
              <span className="area-end">Nước dùng</span>
            </div>
            {input.water.areas.map((area, index) => {
              const line = lines.find((item) => item.id === area.id);
              return area.category === category && line ? <AreaRow key={area.id} area={area} index={index} line={line} /> : null;
            })}
          </div>
          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => update((draft) => void draft.water.areas.push(newArea(category)))}>
            {add}
          </Button>
        </Card>
      ))}
    </>
  );
}

function Results() {
  const { calculation } = useProject();
  const flows = waterFlows(calculation);
  return (
    <>
      <MissingList sheet="c1" />
      <ResultCard title="Nước cấp" icon={<HomeFilled />}>
        <Metric row={flows.dayMax} label="Ngày dùng nhiều nhất" />
        <Metric row={flows.hourMax} label="Giờ cao điểm" />
        <Metric row={flows.secondMax} label="Mỗi giây lúc cao điểm" />
      </ResultCard>
      <ResultCard title="Nước thải" tone="green">
        <Metric row={flows.sewageDay} label="Ngày nhiều nhất" />
        <Metric row={flows.sewageHour} label="Giờ cao điểm" />
      </ResultCard>
    </>
  );
}

/** Thông tin ít đổi của từng khu vực: chú thích, cách nhập số người, khu căn hộ. */
function AreaDetails() {
  const { input, setValue, update } = useProject();
  const items = input.water.areas.map((area, index) => ({ area, index }));

  const setResidential = (index: number) =>
    update((draft) => {
      draft.water.areas.forEach((area, i) => {
        area.isResidential = i === index;
      });
    });

  return (
    <div data-row="c1.residential">
      <FieldError path="water.areas" />
      <Table<(typeof items)[number]>
        size="small"
        bordered
        pagination={false}
        rowKey={(item) => item.area.id}
        dataSource={items}
        scroll={{ x: 660 }}
        columns={[
          { title: 'Khu vực', width: 180, render: (_, { area }) => area.name },
          {
            title: 'Chú thích',
            render: (_, { area, index }) => (
              <Input
                aria-label={`Chú thích - ${area.name}`}
                size="small"
                value={area.note}
                onChange={(e) => setValue(`water.areas.${index}.note`, e.target.value)}
              />
            ),
          },
          {
            title: 'Cách nhập số người',
            width: 180,
            render: (_, { area, index }) =>
              area.method === 'person' ? (
                <Select
                  aria-label={`Cách nhập số người - ${area.name}`}
                  size="small"
                  style={{ width: '100%' }}
                  value={area.peopleMode}
                  options={[
                    { value: 'direct', label: 'Nhập số người' },
                    { value: 'byUnit', label: 'Số phòng × người' },
                  ]}
                  onChange={(value) => setValue(`water.areas.${index}.peopleMode`, value)}
                />
              ) : (
                '—'
              ),
          },
          {
            title: 'Khu căn hộ',
            width: 100,
            align: 'center',
            render: (_, { area, index }) => (
              <>
                <Tooltip title={area.method === 'person' ? 'Lấy định mức cho C.4 và số người cho C.8' : 'Chỉ chọn được khu tính theo số người'}>
                  <Radio
                    aria-label={`Khu căn hộ - ${area.name}`}
                    checked={area.isResidential}
                    disabled={area.category !== 'domestic' || area.method !== 'person'}
                    onChange={() => setResidential(index)}
                  />
                </Tooltip>
                <FieldError path={`water.areas.${index}.isResidential`} />
              </>
            ),
          },
        ]}
      />
    </div>
  );
}

export function WaterPage() {
  const { calculation } = useProject();
  const sheet = calculation.sheets.c1;
  const inputs = simpleInputs(calculation, 'c1');
  const beta = calculation.parts.water.J22;
  const coefficients = advancedRows(calculation, 'c1');
  const areasInvalid = calculation.issues.some((issue) => /^water\.areas(\.\d+\.isResidential)?$/.test(issue.path));

  return (
    <SimpleFrame
      sheet={sheet}
      purpose="Tính lượng nước cả công trình dùng và thải ra mỗi ngày."
      input={
        <>
          {areasInvalid && <Typography.Text type="danger">Cần chọn đúng một khu căn hộ trong Hiệu chỉnh chuyên sâu.</Typography.Text>}
          <AreaList />
          {inputs.includes(beta) && (
            <Card size="small" className="input-card" title="Cần nhập thêm">
              <Flex vertical gap={4}>
                <Typography.Text type="secondary">Số người nằm ngoài khoảng bảng tính tự tra hệ số βmax.</Typography.Text>
                <SimpleField row={beta} label="Hệ số βmax" />
              </Flex>
            </Card>
          )}
        </>
      }
      result={<Results />}
      resultHint="Tổng hợp lượng nước"
      advanced={
        <>
          <AreaDetails />
          <FieldTable sections={[{ title: 'Hệ số tính toán', rows: coefficients }]} />
        </>
      }
    />
  );
}
