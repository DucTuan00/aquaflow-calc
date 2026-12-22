import { Col, Row } from 'antd';
import type { InputErrors } from '../../types/waterSystem';
import { NumberField } from './NumberField';

export function SystemFields({ errors }: { errors: InputErrors }) {
  return (
    <Row gutter={12}>
      <Col xs={24} xl={12}>
        <NumberField field="kDay" error={errors.kDay} />
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="kHour" error={errors.kHour} />
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="undergroundDays" error={errors.undergroundDays} />
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="roofHours" error={errors.roofHours} />
      </Col>
    </Row>
  );
}
