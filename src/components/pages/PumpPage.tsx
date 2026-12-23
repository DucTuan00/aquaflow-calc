// C.3: thông số cần nhập của bơm chuyển và bơm tăng áp; kết quả bể mái, bơm, bình tích áp.
import { SettingFilled } from '@ant-design/icons';
import { Card, Flex, Segmented, Typography } from 'antd';
import { formatValue } from '../../engine/rows';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { AdvancedTable } from '../simple/AdvancedTable';
import { CardTitle } from '../simple/Panel';
import { Metric, MissingList, ResultCard, useCells } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import { type PipeCells, PUMP_GROUPS, simpleInputs } from './simpleView';

const SEGMENTS = [
  ['pump.transfer.discharge', 'Ống đẩy bơm chuyển'],
  ['pump.transfer.suction', 'Ống hút bơm chuyển'],
  ['pump.booster.discharge', 'Ống đẩy bơm tăng áp'],
  ['pump.booster.suction', 'Ống hút bơm tăng áp'],
] as const;

/** Cách lấy đường kính trong của bốn đoạn ống. */
function InsideModes() {
  const { input, setValue } = useProject();
  return (
    <Flex gap={16} wrap>
      {SEGMENTS.map(([path, label]) => {
        const [, pump, segment] = path.split('.') as ['pump', 'transfer' | 'booster', 'discharge' | 'suction'];
        return (
          <Flex key={path} vertical gap={2}>
            <Typography.Text type="secondary">{label}: đường kính trong</Typography.Text>
            <Segmented
              size="small"
              value={input.pump[pump][segment].insideMode}
              options={[
                { value: 'direct', label: 'Nhập trực tiếp' },
                { value: 'wall', label: 'Từ D ngoài và bề dày' },
              ]}
              onChange={(value) => setValue(`${path}.insideMode`, value)}
            />
          </Flex>
        );
      })}
    </Flex>
  );
}

const LOW_HEAD = 'Thấp hơn cột áp cần có';

const PIPE_COLUMNS: [key: Exclude<keyof PipeCells, 'name'>, label: string][] = [
  ['dn', 'Cỡ DN'],
  ['inside', 'Đường kính trong'],
  ['outside', 'Đường kính ngoài'],
  ['wall', 'Bề dày'],
  ['length', 'Chiều dài'],
];

/**
 * Hai dòng ống đẩy / ống hút: DN, đường kính trong (hoặc D ngoài và bề dày), chiều dài. Hai dòng
 * dùng cùng cột thì chỉ ghi nhãn một lần ở hàng tiêu đề.
 */
function PipeGrid({ pipes }: { pipes: PipeCells[] }) {
  const { calculation } = useProject();
  const row = useCells('c3');
  const inputs = new Set<CalcRow>(simpleInputs(calculation, 'c3'));
  const lines = pipes.map((pipe) => ({
    name: pipe.name,
    fields: PIPE_COLUMNS.flatMap(([key, label]) => {
      const found = row(pipe[key]);
      return found && inputs.has(found) ? [{ key, label, row: found }] : [];
    }),
  }));
  const aligned = new Set(lines.map((line) => line.fields.map((field) => field.key).join())).size === 1;

  return (
    <div className={`pipe-grid${aligned ? ' aligned' : ''}`}>
      {aligned && (
        <div className="pipe-row pipe-head" aria-hidden="true">
          <span className="pipe-name" />
          {lines[0].fields.map((field) => (
            <span key={field.key} className="pipe-field">
              {field.label}
            </span>
          ))}
        </div>
      )}
      {lines.map((line) => (
        <div key={line.name} className="pipe-row">
          <div className="pipe-name">{line.name}</div>
          {line.fields.map((field) => (
            <SimpleField key={field.key} row={field.row} label={field.label} className="pipe-field" />
          ))}
        </div>
      ))}
    </div>
  );
}

function Inputs() {
  const row = useCells('c3');
  return (
    <>
      {PUMP_GROUPS.map((group) => (
        <Card key={group.title} size="small" className="input-card" title={<CardTitle icon={<SettingFilled />}>{group.title}</CardTitle>}>
          <div className="field-row">
            {group.fields.map(([cell, label]) => {
              return <SimpleField key={cell} row={row(cell)} label={label} className={cell === 'G46' ? 'field-wide' : ''} />;
            })}
          </div>
          <PipeGrid pipes={group.pipes} />
        </Card>
      ))}
    </>
  );
}

function Results() {
  const row = useCells('c3');
  const value = (cell: string) => {
    const found = row(cell);
    return found.value === null ? '?' : formatValue(found.value, found.digits);
  };
  return (
    <>
      <MissingList sheet="c3" />
      <ResultCard title="Bể nước mái">
        <Metric row={row('E12')} label="Thể tích mỗi két" note={`(${value('E10')} két)`} />
      </ResultCard>
      <ResultCard title="Bơm chuyển lên mái" tone="green" icon={<SettingFilled />}>
        <Metric row={row('E19')} label="Lưu lượng mỗi bơm" note={`(${value('E18')} chạy, ${value('G18')} dự phòng)`} />
        <Metric row={row('E43')} label="Cột áp" check={row('F43')} fail={LOW_HEAD} />
      </ResultCard>
      <ResultCard title="Bơm tăng áp" icon={<SettingFilled />}>
        <Metric row={row('E49')} label="Lưu lượng mỗi bơm" note={`(${value('G48')} bơm)`} />
        <Metric row={row('E73')} label="Cột áp" check={row('F73')} fail={LOW_HEAD} />
      </ResultCard>
      <ResultCard title="Bình tích áp" tone="green">
        <Metric row={row('E80')} label="Thể tích chọn" check={row('F80')} fail="Nhỏ hơn thể tích tính toán" />
      </ResultCard>
    </>
  );
}

export function PumpPage() {
  const { calculation } = useProject();
  return (
    <SimpleFrame
      sheet={calculation.sheets.c3}
      purpose="Chọn bể nước mái, bơm đưa nước lên mái và bơm tăng áp."
      input={<Inputs />}
      result={<Results />}
      advanced={
        <>
          <InsideModes />
          <AdvancedTable sheet="c3" />
        </>
      }
    />
  );
}
