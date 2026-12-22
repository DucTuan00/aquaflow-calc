import { formatNumber } from '../../format';
import type { SchematicLayout } from '../svgUtils';
import { Arrow, COLORS, Label, Pipe } from './primitives';

export function UndergroundTank({ layout, volume }: { layout: SchematicLayout; volume: number }) {
  const left = 310;
  const width = 190;
  const top = layout.bottomY + 30;
  const height = 84;
  const center = left + width / 2;
  const inlet = top + 14;

  return (
    <g>
      <rect x={left} y={top + 26} width={width} height={height - 26} fill={COLORS.water} />
      <line x1={left} x2={left + width} y1={top + 26} y2={top + 26} stroke={COLORS.supply} strokeWidth={1.2} />
      <rect x={left} y={top} width={width} height={height} fill="none" stroke={COLORS.wall} strokeWidth={2} />
      <Label x={center} y={top + 48} anchor="middle" bold size={12}>
        BỂ NƯỚC NGẦM
      </Label>
      <Label x={center} y={top + 68} anchor="middle" size={12}>
        {`V = ${formatNumber(volume, 2)} m³`}
      </Label>

      <Pipe d={`M 624 ${inlet} H ${left + width}`} color={COLORS.supply} />
      <Arrow x={left + width + 8} y={inlet} direction="left" color={COLORS.supply} />
      <Label x={566} y={inlet - 7} anchor="middle">
        Cấp nước đô thị
      </Label>
    </g>
  );
}
