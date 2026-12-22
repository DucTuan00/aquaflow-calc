import { Card, Col, Row, Statistic } from 'antd';
import type { CalculationResult } from '../../types/waterSystem';
import { formatNumber } from '../format';

const VALUE_STYLE = { color: '#0b5cad', fontSize: 22 };

function Metric({ title, value, unit }: { title?: string; value: number; unit: string }) {
  return (
    <Statistic
      title={title}
      value={value}
      suffix={unit}
      formatter={(raw) => formatNumber(Number(raw), 2)}
      valueStyle={VALUE_STYLE}
    />
  );
}

export function KpiCards({ result }: { result: CalculationResult }) {
  return (
    <Row gutter={[12, 12]}>
      <Col xs={24} sm={12} xl={6}>
        <Card size="small" className="kpi-card">
          <Metric title="Tổng lưu lượng ngày đêm" value={result.maxDailyDemand} unit="m³/ngày" />
        </Card>
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <Card size="small" className="kpi-card">
          <Metric title="Dung tích bể ngầm" value={result.undergroundTankVolume} unit="m³" />
        </Card>
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <Card size="small" className="kpi-card">
          <Metric title="Dung tích bể mái" value={result.roofTankVolume} unit="m³" />
        </Card>
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <Card size="small" className="kpi-card">
          <Metric title="Lưu lượng & Cột áp bơm" value={result.pumpFlow} unit="m³/h" />
          <Metric value={result.pumpHead} unit="m" />
        </Card>
      </Col>
    </Row>
  );
}
