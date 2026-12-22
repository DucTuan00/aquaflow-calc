import { CheckCircleOutlined, CloseCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { Tag, Tooltip } from 'antd';
import type { CalcStatus } from '../../types/waterSystem';
import { STATUS_TEXT } from './rowStyle';

const STYLE: Record<CalcStatus, { color: string; icon: JSX.Element }> = {
  pass: { color: 'success', icon: <CheckCircleOutlined /> },
  fail: { color: 'error', icon: <CloseCircleOutlined /> },
  check: { color: 'warning', icon: <ExclamationCircleOutlined /> },
};

export function StatusTag({ status, reason }: { status: CalcStatus; reason?: string | null }) {
  const tag = (
    <Tag color={STYLE[status].color} icon={STYLE[status].icon} style={{ marginInlineEnd: 0 }}>
      {STATUS_TEXT[status]}
    </Tag>
  );
  return reason ? <Tooltip title={reason}>{tag}</Tooltip> : tag;
}
