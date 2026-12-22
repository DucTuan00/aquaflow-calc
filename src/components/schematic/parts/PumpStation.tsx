import { formatNumber } from '../../format';
import type { SchematicLayout } from '../svgUtils';
import { COLORS, Label, Pipe } from './primitives';
import { PIPE_Y } from './Risers';

interface PumpStationProps {
  layout: SchematicLayout;
  flow: number;
  head: number;
  power: number;
}

/** Trạm bơm: 1 làm việc + 1 dự phòng, hút từ bể ngầm và đẩy lên bể mái. */
export function PumpStation({ layout, flow, head, power }: PumpStationProps) {
  const { bottomY, x } = layout;
  const pumps = [x.discharge - 28, x.discharge + 30];
  const header = bottomY + PIPE_Y.pumpHeader;
  const pumpY = bottomY + 74;
  const suction = bottomY + 100;
  const center = x.discharge;

  return (
    <g>
      <rect x={146} y={bottomY + 30} width={126} height={84} fill="none" stroke={COLORS.wall} strokeDasharray="5 3" />
      <Pipe d={`M 310 ${suction} H ${pumps[0]}`} color={COLORS.discharge} />
      <Pipe d={`M ${pumps[0]} ${header} H ${pumps[1]}`} color={COLORS.discharge} />
      {pumps.map((px, index) => (
        <g key={px}>
          <Pipe d={`M ${px} ${suction} V ${header}`} color={COLORS.discharge} />
          <circle cx={px} cy={pumpY} r={14} fill={COLORS.white} stroke={COLORS.ink} strokeWidth={1.8} />
          <path d={`M ${px} ${pumpY - 14} L ${px - 12} ${pumpY + 7} L ${px + 12} ${pumpY + 7} Z`} fill={COLORS.discharge} />
          <Label x={px + (index === 0 ? -18 : 18)} y={pumpY + 4} anchor={index === 0 ? 'end' : 'start'} size={10}>
            {index === 0 ? 'LV' : 'DP'}
          </Label>
        </g>
      ))}
      <Label x={center} y={bottomY + 130} anchor="middle" bold>
        Trạm bơm (1 LV + 1 DP)
      </Label>
      <Label x={center} y={bottomY + 146} anchor="middle">
        {`Q = ${formatNumber(flow, 2)} m³/h; H = ${formatNumber(head, 2)} m`}
      </Label>
      <Label x={center} y={bottomY + 162} anchor="middle" color={COLORS.muted}>
        {`P ≈ ${formatNumber(power, 2)} kW`}
      </Label>
    </g>
  );
}
