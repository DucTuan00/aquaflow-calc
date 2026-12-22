// Ô nhập gắn với một đường dẫn trong dữ liệu dự án, kèm chế độ Tự tính / Nhập tay.
import { Button, Input, Segmented, Select, Space, Tooltip } from 'antd';
import { UndoOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { getAt } from '../../state/paths';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow } from '../../types/waterSystem';
import { fieldMeta } from './fieldMeta';
import { LimitedNumber } from './NumberField';

interface FieldInputProps {
  path: string;
  label: string;
  compact?: boolean;
  unit?: string;
  /** Viền vàng và chữ mờ "Nhập" khi ô cần nhập còn trống; màu đỏ chỉ dành cho giá trị sai. */
  missing?: boolean;
}

/** Ô nhập theo đường dẫn; lỗi kiểm tra dữ liệu làm viền ô đỏ (thông báo do nơi gọi hiển thị). */
export function FieldInput({ path, label, compact, unit, missing }: FieldInputProps) {
  const { input, calculation, setValue } = useProject();
  const meta = fieldMeta(path, input);
  const raw = getAt(input, path);
  // Ô chưa nhập thì chỉ là "cần nhập", không tính là sai.
  const empty = Boolean(missing) && (raw === null || raw === '');
  const status = !empty && calculation.issues.some((issue) => issue.path === path) ? ('error' as const) : undefined;
  const className = empty ? 'input-missing' : undefined;
  const size = compact ? ('small' as const) : ('middle' as const);

  if (meta.kind === 'select') {
    return (
      <Select
        aria-label={label}
        size={size}
        status={status}
        className={className}
        style={{ width: '100%' }}
        popupMatchSelectWidth={false}
        value={(raw as string | number | null) ?? undefined}
        placeholder="Chọn"
        options={meta.options}
        allowClear={meta.clearable}
        onChange={(value) => setValue(path, value ?? null)}
      />
    );
  }
  if (meta.kind === 'text') {
    return (
      <Input
        aria-label={label}
        size={size}
        status={status}
        className={className}
        placeholder={empty ? 'Nhập' : undefined}
        value={(raw as string | null) ?? ''}
        onChange={(event) => setValue(path, event.target.value)}
      />
    );
  }
  return (
    <LimitedNumber
      aria-label={label}
      size={size}
      status={status}
      className={className}
      placeholder={empty ? 'Nhập' : meta.placeholder}
      unit={unit}
      value={raw as number | null}
      onChange={(value) => setValue(path, value)}
    />
  );
}

/** Lỗi kiểm tra dữ liệu của một đường dẫn, hiện ngay dưới ô. */
export function FieldError({ path }: { path: string }) {
  const { calculation } = useProject();
  const issue = calculation.issues.find((item) => item.path === path);
  return issue ? (
    <div className="field-error" role="alert">
      {issue.cause}. {issue.fix}
    </div>
  ) : null;
}

/** Giá trị tự tính có thể chuyển sang nhập tay. */
export function OverrideEditor({ row, display, compact }: { row: CalcRow; display: string; compact?: boolean }) {
  const { input, setValue } = useProject();
  const path = row.path!;
  const override = getAt(input, path) as number | null;
  // Giữ chế độ nhập tay khi người dùng đang xóa trống ô để gõ lại.
  const [editing, setEditing] = useState(false);
  const manual = override !== null || editing;
  const meta = fieldMeta(path, input);

  const toAuto = () => {
    setEditing(false);
    setValue(path, null);
  };
  const toManual = () => {
    setEditing(true);
    if (typeof row.value === 'number') setValue(path, row.value);
  };

  if (compact && meta.kind === 'select') {
    return (
      <div className="override">
        <Space.Compact>
          <Select
            aria-label={row.label}
            size="small"
            style={{ minWidth: 92 }}
            popupMatchSelectWidth={false}
            value={override ?? 'auto'}
            options={[{ value: 'auto', label: 'Tự chọn' }, ...(meta.options ?? [])]}
            // Ô đang tự chọn hiện cỡ được chọn; danh sách vẫn ghi "Tự chọn".
            labelRender={({ value, label }) =>
              value === 'auto' ? (meta.options?.find((option) => option.value === row.value)?.label ?? display) : label
            }
            onChange={(value) => setValue(path, value === 'auto' ? null : value)}
          />
          {override !== null && (
            <Tooltip title="Quay về tự chọn">
              <Button size="small" aria-label="Quay về tự chọn" icon={<UndoOutlined />} onClick={toAuto} />
            </Tooltip>
          )}
        </Space.Compact>
      <span className="override-mode">{override === null ? 'Tự chọn' : 'Nhập tay'}</span>
      </div>
    );
  }

  return (
    <div className="override">
      {manual ? <FieldInput path={path} label={row.label} compact={compact} /> : <strong>{display}</strong>}
      <Segmented
        size="small"
        value={manual ? 'manual' : 'auto'}
        options={[
          { value: 'auto', label: 'Tự tính' },
          { value: 'manual', label: 'Nhập tay' },
        ]}
        onChange={(value) => (value === 'auto' ? toAuto() : toManual())}
      />
    </div>
  );
}
