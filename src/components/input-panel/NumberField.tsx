import { InputNumber } from 'antd';

export interface LimitedNumberProps {
  id?: string;
  value?: number | null;
  onChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  disabled?: boolean;
  status?: 'error';
  className?: string;
  size?: 'small' | 'middle';
  'aria-label'?: string;
}

/**
 * InputNumber của Ant Design không phát onChange khi đang gõ giá trị ngoài miền
 * và tự ép về biên khi rời ô. Ở đây giá trị ngoài miền vẫn được đưa vào dữ liệu
 * để Zod báo lỗi ngay tại trường.
 */
export function LimitedNumber({ value, onChange, min, max, unit, ...rest }: LimitedNumberProps) {
  const isOutside = (n: number) => (min !== undefined && n < min) || (max !== undefined && n > max);
  const outOfRange = typeof value === 'number' && isOutside(value);

  return (
    <InputNumber<number>
      {...rest}
      value={value}
      min={min}
      max={max}
      decimalSeparator=","
      changeOnBlur={!outOfRange}
      addonAfter={unit || undefined}
      style={{ width: '100%' }}
      onChange={(next) => onChange?.(next)}
      onInput={(text) => {
        const typed = Number(text.trim().replace(',', '.'));
        if (text.trim() !== '' && Number.isFinite(typed) && isOutside(typed)) {
          onChange?.(typed);
        }
      }}
    />
  );
}
