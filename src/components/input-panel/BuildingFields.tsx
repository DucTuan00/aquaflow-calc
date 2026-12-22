import { Col, Form, Input, Row } from 'antd';
import { PROJECT_NAME_LABEL, PROJECT_NAME_MAX_LENGTH } from '../../constants/defaults';
import type { InputErrors } from '../../types/waterSystem';
import { NumberField } from './NumberField';

export function BuildingFields({ errors }: { errors: InputErrors }) {
  return (
    <Row gutter={12}>
      <Col span={24}>
        <Form.Item
          name="projectName"
          label={PROJECT_NAME_LABEL}
          validateStatus={errors.projectName ? 'error' : undefined}
          help={errors.projectName}
        >
          <Input maxLength={PROJECT_NAME_MAX_LENGTH} placeholder="Nhập tên dự án" />
        </Form.Item>
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="floors" error={errors.floors} />
      </Col>
      <Col xs={24} xl={12}>
        <NumberField field="basements" error={errors.basements} />
      </Col>
      <Col span={24}>
        <NumberField field="floorHeight" error={errors.floorHeight} />
      </Col>
    </Row>
  );
}
