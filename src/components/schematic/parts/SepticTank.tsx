import { formatNumber } from '../../format';
import type { SchematicLayout } from '../svgUtils';
import { Arrow, COLORS, Label, Pipe } from './primitives';
import { PIPE_Y } from './Risers';

export function SepticTank({ layout, volume }: { layout: SchematicLayout; volume: number }) {
  const left = 660;
  const width = 170;
  const top = layout.bottomY + PIPE_Y.septicTop;
  const height = 84;
  const center = left + width / 2;
  const outlet = top + 40;
  // Chừa khoảng trống trước khung tên.
  const outletEnd = layout.x.sideLeft - 30;

  return (
    <g>
      <rect x={left} y={top + 26} width={width} height={height - 26} fill={COLORS.waste} />
      <line x1={left} x2={left + width} y1={top + 26} y2={top + 26} stroke={COLORS.drain} strokeWidth={1.2} />
      <rect x={left} y={top} width={width} height={height} fill="none" stroke={COLORS.wall} strokeWidth={2} />
      <Label x={center} y={top + 48} anchor="middle" bold size={12}>
        BỂ TỰ HOẠI
      </Label>
      <Label x={center} y={top + 68} anchor="middle" size={12}>
        {`V = ${formatNumber(volume, 2)} m³`}
      </Label>

      <Pipe d={`M ${left + width} ${outlet} H ${outletEnd - 6}`} color={COLORS.drain} />
      <Arrow x={outletEnd - 4} y={outlet} direction="right" color={COLORS.drain} />
      <Label x={(left + width + outletEnd) / 2} y={outlet - 8} anchor="middle">
        Ra cống ngoài
      </Label>
    </g>
  );
}
