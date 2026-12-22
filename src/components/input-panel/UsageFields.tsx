import { Col, Row } from 'antd';
import type { InputErrors } from '../../types/waterSystem';
import { NumberField } from './NumberField';

export function UsageFields({ errors }: { errors: InputErrors }) {
  return (
    <Row gutter={12}>
      <Col xs={24} xl={12}>
        <NumberField field="apartmentsPerFloor" error={errors.apartmentsPerFloor} />
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="peoplePerApartment" error={errors.peoplePerApartment} />
      </Col>
      <Col span={24}>
        <NumberField field="waterStandard" error={errors.waterStandard} />
      </Col>
    </Row>
  );
}
