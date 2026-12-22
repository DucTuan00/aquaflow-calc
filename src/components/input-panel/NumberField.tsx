import { Form, InputNumber } from 'antd';
import { INPUT_LIMITS } from '../../constants/defaults';
import type { NumericInputKey } from '../../types/waterSystem';

interface LimitedNumberProps {
  id?: string;
  value?: number | null;
  onChange?: (value: number | null) => void;
  field: NumericInputKey;
}

/**
 * InputNumber của Ant Design không phát onChange khi đang gõ giá trị ngoài miền
 * và tự ép về biên khi rời ô. Ở đây giá trị ngoài miền vẫn được đưa vào form
 * để Zod báo lỗi ngay tại trường.
 */
function LimitedNumber({ id, value, onChange, field }: LimitedNumberProps) {
  const { min, max, step, unit } = INPUT_LIMITS[field];
  const outOfRange = typeof value === 'number' && (value < min || value > max);

  return (
    <InputNumber<number>
      id={id}
      value={value}
      min={min}
      max={max}
      step={step}
      decimalSeparator=","
      changeOnBlur={!outOfRange}
      addonAfter={unit}
      style={{ width: '100%' }}
      onChange={(next) => onChange?.(next)}
      onInput={(text) => {
        const typed = Number(text.trim().replace(',', '.'));
        if (text.trim() !== '' && Number.isFinite(typed) && (typed < min || typed > max)) {
          onChange?.(typed);
        }
      }}
    />
  );
}

export function NumberField({ field, error }: { field: NumericInputKey; error?: string }) {
  return (
    <Form.Item
      name={field}
      label={INPUT_LIMITS[field].label}
      validateStatus={error ? 'error' : undefined}
      help={error}
    >
      <LimitedNumber field={field} />
    </Form.Item>
  );
}
