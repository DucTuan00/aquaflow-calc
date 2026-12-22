import type { SchematicLayout } from '../svgUtils';
import { COLORS, Label } from './primitives';

/** Khung nhà: các sàn, tường bao và đường mặt đất. */
export function FloorStack({ layout }: { layout: SchematicLayout }) {
  const { x, roofY, groundY, bottomY, levels } = layout;
  const wallWidth = x.wallRight - x.wallLeft;
  const hasBasement = bottomY > groundY;
  const groundEnd = x.wallRight + 52;
  const hatches: number[] = [];
  for (let hx = x.wallRight + 8; hx < groundEnd - 6; hx += 10) hatches.push(hx);

  return (
    <g>
      {hasBasement && (
        <rect x={x.wallLeft} y={groundY} width={wallWidth} height={bottomY - groundY} fill={COLORS.basementFill} />
      )}

      {levels.map(({ floor, y }) => (
        <line
          key={floor.number}
          x1={14}
          x2={x.wallRight}
          y1={y}
          y2={y}
          stroke={COLORS.slab}
          strokeWidth={1}
          strokeDasharray={floor.kind === 'basement' ? '7 4' : undefined}
        />
      ))}

      <line x1={14} x2={x.wallRight} y1={roofY} y2={roofY} stroke={COLORS.wall} strokeWidth={2.5} />
      {[x.wallLeft, x.wallRight].map((wall) => (
        <g key={wall}>
          <line x1={wall} x2={wall} y1={roofY} y2={groundY} stroke={COLORS.wall} strokeWidth={2} />
          {hasBasement && (
            <line x1={wall} x2={wall} y1={groundY} y2={bottomY} stroke={COLORS.wall} strokeWidth={2} strokeDasharray="7 4" />
          )}
        </g>
      ))}

      <line x1={14} x2={groundEnd} y1={groundY} y2={groundY} stroke={COLORS.ink} strokeWidth={2.5} />
      {hatches.map((hx) => (
        <line key={hx} x1={hx} y1={groundY + 8} x2={hx + 8} y2={groundY + 1} stroke={COLORS.ink} strokeWidth={1} />
      ))}
      <Label x={x.wallRight + 6} y={groundY - 6} bold>
        Mặt đất
      </Label>
    </g>
  );
}
