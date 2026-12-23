// Phần Kết quả: số to kèm đơn vị, dấu đạt/không đạt và khung cho biết còn thiếu gì.
import { CheckOutlined } from '@ant-design/icons';
import { Button, Card, Flex, Tooltip } from 'antd';
import { type ReactNode, useRef } from 'react';
import { formatValue } from '../../engine/rows';
import { useNavigation } from '../../state/navigation';
import { useProject } from '../../state/ProjectContext';
import type { CalcRow, SheetId } from '../../types/waterSystem';
import { StatusTag } from '../result-panel/StatusTag';
import { DropIcon } from './graphics';
import { type MissingItem, missingItems } from './missing';
import { CardTitle, type Tone } from './Panel';

const SHOWN = 5;

type Target = HTMLElement | NonNullable<MissingItem['target']>;

/**
 * Đi lần lượt qua các ô còn trống: ô có trên trang thì đưa con trỏ tới, ô nằm trong drawer Sửa thì
 * mở drawer đó.
 */
function useNextEmpty(empty: MissingItem[]) {
  const { navigate } = useNavigation();
  const last = useRef<{ id: HTMLElement | string; index: number } | null>(null);
  return () => {
    const onPage = [...document.querySelectorAll<HTMLElement>('.simple-page .input-missing')];
    const hidden = empty.flatMap((item) =>
      item.target && !document.querySelector(`.simple-page [data-row="${CSS.escape(item.target.key ?? '')}"]`) ? [item.target] : [],
    );
    const targets: Target[] = [...onPage, ...hidden];
    if (targets.length === 0) return;
    const idOf = (target: Target) => (target instanceof HTMLElement ? target : (target.key ?? target.page));
    const found = targets.findIndex((target) => idOf(target) === last.current?.id);
    // Ô vừa đi tới đã được điền thì ô kế tiếp đã dồn về đúng vị trí cũ.
    const index = (found >= 0 ? found + 1 : (last.current?.index ?? 0)) % targets.length;
    const target = targets[index];
    last.current = { id: idOf(target), index };
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ block: 'center' });
      (target.querySelector('input') ?? target).focus({ preventScroll: true });
    } else navigate(target.page, target.key);
  };
}

interface MissingListProps {
  sheet: SheetId;
}

/**
 * Còn thiếu gì thì mới có kết quả: số ô trống ở phần Nhập của trang, mục khác cần nhập trước và
 * các nguyên nhân khác (giá trị sai, không tra được, lỗi ở phần chuyên sâu). Không ghi địa chỉ ô.
 */
export function MissingList({ sheet }: MissingListProps) {
  const { calculation } = useProject();
  const { navigate } = useNavigation();
  const items = missingItems(calculation, sheet);
  const empty = items.filter((item) => item.empty);
  const next = useNextEmpty(empty);
  const rest = items.filter((item) => !item.empty);
  if (empty.length === 0 && rest.length === 0) return null;

  return (
    <div className="missing" role="status">
      {empty.length > 0 && (
        <Flex justify="space-between" align="center" gap={8} wrap>
          <strong>Còn {empty.length} ô cần nhập</strong>
          <Button size="small" onClick={next}>
            Tới ô tiếp theo
          </Button>
        </Flex>
      )}
      {rest.slice(0, SHOWN).map((item) => (
        <div key={item.text}>
          {item.target ? (
            <Button type="link" className="missing-link" onClick={() => navigate(item.target!.page, item.target!.key)}>
              {item.text}
            </Button>
          ) : (
            item.text
          )}
        </div>
      ))}
      {rest.length > SHOWN && <div>và {rest.length - SHOWN} mục khác</div>}
    </div>
  );
}

interface ResultCardProps {
  title: string;
  tone?: Tone;
  icon?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}

export function ResultCard({ title, tone = 'blue', icon = <DropIcon />, extra, children }: ResultCardProps) {
  return (
    <Card size="small" title={<CardTitle icon={icon}>{title}</CardTitle>} extra={extra} className={`result-card tone-${tone}`}>
      <Flex vertical gap={4}>
        {children}
      </Flex>
    </Card>
  );
}

/** Đạt chỉ là một dấu ✓ nhỏ; không đạt hoặc cần kiểm tra thì ghi chữ kèm lý do. */
export function Verdict({ row, fail }: { row: CalcRow; fail: string }) {
  if (!row.status || row.value === null) return null;
  if (row.status === 'pass') {
    return (
      <Tooltip title="Đạt">
        <CheckOutlined className="pass-mark" aria-label="Đạt" data-row={row.key} />
      </Tooltip>
    );
  }
  return (
    <span className="verdict" data-row={row.key}>
      <StatusTag status={row.status} />
      <span className="verdict-reason">{row.reason ?? fail}</span>
    </span>
  );
}

interface MetricProps {
  row: CalcRow;
  label: string;
  note?: string;
  unit?: string;
  /** Ô kiểm tra đi kèm giá trị này. */
  check?: CalcRow;
  fail?: string;
}

export function Metric({ row, label, note, unit = row.unit, check, fail = '' }: MetricProps) {
  return (
    <div className="metric" data-row={row.key}>
      <span className="metric-label">
        {label}
        {note && <span className="metric-note"> {note}</span>}
      </span>
      {row.value === null ? (
        <span className="metric-empty">—</span>
      ) : (
        <span className="metric-value">
          <strong>{formatValue(row.value, row.digits)}</strong> {unit}
        </span>
      )}
      {check && <Verdict row={check} fail={fail} />}
    </div>
  );
}

/** Tra ô của một bảng tính bố cục cố định theo địa chỉ. */
export function useCells(sheet: SheetId) {
  const { calculation } = useProject();
  const byCell = new Map(calculation.sheets[sheet].rows.map((row) => [row.cell, row]));
  return (cell: string) => byCell.get(cell)!;
}
