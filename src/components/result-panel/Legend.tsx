import { CELL_KINDS, type CellKind } from './rowStyle';

const ITEMS: CellKind[] = ['input', 'default', 'auto', 'result', 'linked'];

export function Legend() {
  return (
    <div className="legend" aria-label="Chú giải màu ô">
      {ITEMS.map((kind) => (
        <span key={kind} className="legend-item">
          <span className={`legend-swatch cell-${kind}`} />
          {CELL_KINDS[kind].label}
        </span>
      ))}
      <span className="legend-item">
        <span className="legend-swatch cell-header" />
        Tiêu đề
      </span>
      <span className="legend-note">
        Nhập số dùng dấu phẩy cho phần thập phân. Ô "Tự tính / Nhập tay" giữ chế độ tự động nếu không cần chọn khác.
      </span>
    </div>
  );
}
