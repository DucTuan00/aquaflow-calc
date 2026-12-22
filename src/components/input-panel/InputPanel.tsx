import { Collapse, Form, type FormInstance } from 'antd';
import type { InputErrors, WaterSystemInput } from '../../types/waterSystem';
import { BuildingFields } from './BuildingFields';
import { SystemFields } from './SystemFields';
import { UsageFields } from './UsageFields';

interface InputPanelProps {
  form: FormInstance<WaterSystemInput>;
  errors: InputErrors;
  initialValues: WaterSystemInput;
  onValuesChange: (values: WaterSystemInput) => void;
}

export function InputPanel({ form, errors, initialValues, onValuesChange }: InputPanelProps) {
  return (
    <Form
      form={form}
      layout="vertical"
      size="middle"
      initialValues={initialValues}
      onValuesChange={(_changed, all) => onValuesChange(all)}
    >
      <Collapse
        defaultActiveKey={['building', 'usage', 'system']}
        items={[
          { key: 'building', label: '1. Thông tin công trình', children: <BuildingFields errors={errors} /> },
          { key: 'usage', label: '2. Quy mô sử dụng', children: <UsageFields errors={errors} /> },
          { key: 'system', label: '3. Thông số hệ thống', children: <SystemFields errors={errors} /> },
        ]}
      />
    </Form>
  );
}
