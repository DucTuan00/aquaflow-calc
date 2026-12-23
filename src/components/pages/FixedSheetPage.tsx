// C.2, C.7, C.8: vài ô cần nhập bên trái, kết quả bên phải; phần còn lại ở chuyên sâu.
import { DashboardFilled, SettingFilled } from '@ant-design/icons';
import { Button, Card } from 'antd';
import type { ReactNode } from 'react';
import { formatValue } from '../../engine/rows';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { StatusTag } from '../result-panel/StatusTag';
import { AdvancedTable } from '../simple/AdvancedTable';
import { CardTitle } from '../simple/Panel';
import { Metric, MissingList, ResultCard, useCells, Verdict } from '../simple/results';
import { SimpleField } from '../simple/SimpleField';
import { SimpleFrame } from '../simple/SimpleFrame';
import type { FixedSheetId } from './sheetSections';

interface PageProps {
  id: FixedSheetId;
  purpose: string;
  title: string;
  fields: [cell: string, label: string][];
  results: ReactNode;
}

function Page({ id, purpose, title, fields, results }: PageProps) {
  const { calculation } = useProject();
  const cell = useCells(id);
  return (
    <SimpleFrame
      sheet={calculation.sheets[id]}
      purpose={purpose}
      input={
        <Card size="small" className="input-card" title={<CardTitle icon={<SettingFilled />}>{title}</CardTitle>}>
          <div className="field-row">
            {fields.map(([address, label]) => (
              <SimpleField key={address} row={cell(address)} label={label} />
            ))}
          </div>
        </Card>
      }
      result={
        <>
          <MissingList sheet={id} />
          {results}
        </>
      }
      advanced={<AdvancedTable sheet={id} />}
    />
  );
}

/** Hai kiểm tra của đồng hồ gộp thành một trạng thái, không đạt thì nói lý do. */
function MeterVerdict({ checks }: { checks: [row: CalcRow, fail: string][] }) {
  const bad = checks.filter(([row]) => row.status && row.status !== 'pass' && row.value !== null);
  if (bad.length === 0) {
    return checks.every(([row]) => row.status === 'pass') ? <Verdict row={checks[0][0]} fail="" /> : null;
  }
  return (
    <span className="verdict" data-row={bad[0][0].key}>
      <StatusTag status={bad.some(([row]) => row.status === 'fail') ? 'fail' : 'check'} />
      {bad.map(([row, fail]) => (
        <span key={row.key} className="verdict-reason" data-row={row.key}>
          {row.reason ?? fail}
        </span>
      ))}
    </span>
  );
}

export function TankPage() {
  const cell = useCells('c2');
  const { navigate } = useNavigation();
  const meter = cell('F32');
  const roofCount = cell('E23').value;
  return (
    <Page
      id="c2"
      purpose="Tính bể nước ngầm, ống cấp vào bể và đồng hồ nước."
      title="Bể ngầm và đường ống cấp"
      fields={[
        ['E9', 'Số ngày dự trữ nước'],
        ['E32', 'Cỡ đồng hồ nước'],
        ['E29', 'Đường kính ngoài ống cấp'],
        ['G28', 'Bề dày ống cấp'],
      ]}
      results={
        <>
          <ResultCard title="Bể nước ngầm">
            <Metric row={cell('E12')} label="Thể tích chọn" />
            <Metric row={cell('E14')} label="Trong đó bể thô" />
            <Metric row={cell('E16')} label="Bể tinh" />
          </ResultCard>
          <ResultCard
            title="Bể nước mái"
            tone="green"
            extra={
              <Button type="link" size="small" onClick={() => navigate('c3')}>
                Chỉnh ở C.3
              </Button>
            }
          >
            <Metric row={cell('E24')} label="Thể tích mỗi két" note={roofCount === null ? undefined : `(${formatValue(roofCount, 0)} két)`} />
          </ResultCard>
          <ResultCard title="Ống cấp vào bể">
            <Metric row={cell('E27')} label="Vận tốc nước" />
          </ResultCard>
          <ResultCard title="Đồng hồ nước" tone="green" icon={<DashboardFilled />}>
            <div className="metric" data-row={meter.key}>
              <span className="metric-label">Đồng hồ</span>
              {meter.value === null ? (
                <span className="metric-empty">—</span>
              ) : (
                <span className="metric-value">
                  <strong>{meter.value}</strong>
                </span>
              )}
              <MeterVerdict
                checks={[
                  [cell('F35'), 'Lưu lượng sử dụng nằm ngoài dải đo của đồng hồ'],
                  [cell('F39'), 'Tổn thất áp qua đồng hồ từ 1 m trở lên'],
                ]}
              />
            </div>
          </ResultCard>
        </>
      }
    />
  );
}

export function SepticPage() {
  const cell = useCells('c7');
  return (
    <Page
      id="c7"
      purpose="Tính thể tích bể tự hoại."
      title="Bể tự hoại"
      fields={[['D9', 'Chiều cao mực nước']]}
      results={
        <ResultCard title="Bể tự hoại">
          <Metric row={cell('D7')} label="Thể tích bể" />
          <Metric row={cell('D8')} label="Diện tích bề mặt" />
        </ResultCard>
      }
    />
  );
}

export function GreasePage() {
  const cell = useCells('c8');
  return (
    <Page
      id="c8"
      purpose="Tính thể tích bể tách mỡ cho nước thải nhà bếp."
      title="Bể tách mỡ"
      fields={[['D11', 'Chiều cao mực nước']]}
      results={
        <ResultCard title="Bể tách mỡ" tone="green">
          <Metric row={cell('D5')} label="Thể tích bể" />
          <Metric row={cell('D10')} label="Diện tích bề mặt" />
          <Metric row={cell('D6')} label="Số suất ăn" />
        </ResultCard>
      }
    />
  );
}
