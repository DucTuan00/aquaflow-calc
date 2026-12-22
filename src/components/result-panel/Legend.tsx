import { CELL_KINDS, type CellKind } from './rowStyle';

const ORDER: CellKind[] = ['input', 'default', 'auto', 'result', 'linked'];

/** Chú giải đúng những màu có trong khối đang xem. */
export function Legend({ kinds }: { kinds: Set<CellKind> }) {
  return (
    <div className="legend" aria-label="Chú giải màu ô">
      {ORDER.filter((kind) => kinds.has(kind)).map((kind) => (
        <span key={kind} className="legend-item">
          <span className={`legend-swatch cell-${kind}`} />
          {CELL_KINDS[kind].label}
        </span>
      ))}
      <span className="legend-note">Dùng dấu phẩy cho phần thập phân.</span>
    </div>
  );
}
