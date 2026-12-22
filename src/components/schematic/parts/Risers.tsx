import type { SchematicData } from '../../../types/waterSystem';
import type { SchematicLayout } from '../svgUtils';
import { Arrow, COLORS, Label, Pipe, Valve } from './primitives';

/** Tung độ các điểm nối của ống đứng, dùng chung với bể và trạm bơm. */
export const PIPE_Y = {
  roofInlet: 58,
  roofTankBottom: 120,
  pumpHeader: 46,
  septicTop: 30,
} as const;

/** Ba trục đứng (đẩy lên mái, cấp xuống, thoát) cùng các nhánh từng tầng. */
export function Risers({ data, layout }: { data: SchematicData; layout: SchematicLayout }) {
  const { x, roofY, bottomY, floorHeight, levels } = layout;
  const floors = levels.filter((level) => level.floor.kind === 'floor');
  const lowest = floors[0];
  const septicY = bottomY + PIPE_Y.septicTop;
  const pumpY = bottomY + PIPE_Y.pumpHeader;
  const branchY = (y: number) => y - 15;
  const drainY = (y: number) => y - 8;
  const fixtureWidth = x.fixtureRight - x.fixtureLeft;

  // Mũi tên trên ống đứng đặt ở giữa một số dải tầng cho đỡ rối.
  const arrowLevels = floors.filter(
    (level) => level.floor.number % 4 === 2 && !data.prvFloors.includes(level.floor.number),
  );

  return (
    <g>
      {/* Ống đẩy từ trạm bơm lên bể mái */}
      <Pipe
        d={`M ${x.discharge} ${pumpY} V ${PIPE_Y.roofInlet} H 248`}
        color={COLORS.discharge}
        width={4.5}
      />
      <Arrow x={238} y={PIPE_Y.roofInlet} direction="right" color={COLORS.discharge} />
      <Arrow x={x.discharge} y={roofY - 14} direction="up" color={COLORS.discharge} />
      <Arrow x={x.discharge} y={bottomY + 14} direction="up" color={COLORS.discharge} />
      <Label x={x.discharge - 9} y={roofY - 30} color={COLORS.discharge} anchor="end" bold>
        {`Ống đẩy DN${data.dischargeDN}`}
      </Label>

      {/* Trục cấp xuống */}
      <Pipe
        d={`M ${x.supply} ${PIPE_Y.roofTankBottom} V ${branchY(lowest.y)}`}
        color={COLORS.supply}
        width={4}
      />
      <Arrow x={x.supply} y={roofY - 14} direction="down" color={COLORS.supply} />
      <Label x={x.supply + 9} y={roofY - 30} color={COLORS.supply} bold>
        {`Trục cấp DN${data.supplyRiserDN}`}
      </Label>

      {/* Trục thoát, kéo lên mái làm ống thông hơi */}
      <Pipe d={`M ${x.drain} ${roofY - 50} V ${septicY}`} color={COLORS.drain} width={4} />
      <path
        d={`M ${x.drain - 8} ${roofY - 50} H ${x.drain + 8}`}
        stroke={COLORS.drain}
        strokeWidth={3}
        fill="none"
      />
      <Label x={x.drain + 14} y={roofY - 46} color={COLORS.muted}>
        Thông hơi
      </Label>
      <Label x={x.drain + 9} y={roofY - 30} color={COLORS.drain} bold>
        {`Trục thoát DN${data.drainageDN}`}
      </Label>
      <Arrow x={x.drain} y={bottomY + 14} direction="down" color={COLORS.drain} />

      {floors.map(({ floor, y }) => (
        <g key={floor.number}>
          <Pipe d={`M ${x.supply} ${branchY(y)} H ${x.fixtureLeft}`} color={COLORS.supply} width={2} />
          <Arrow x={(x.supply + x.fixtureLeft) / 2 + 30} y={branchY(y)} direction="right" color={COLORS.supply} />
          <Pipe d={`M ${x.fixtureRight} ${drainY(y)} H ${x.drain}`} color={COLORS.drain} width={2} />
          <Arrow x={(x.fixtureRight + x.drain) / 2} y={drainY(y)} direction="right" color={COLORS.drain} />
          <rect x={x.fixtureLeft} y={y - 24} width={fixtureWidth} height={19} fill={COLORS.white} stroke={COLORS.wall} />
          <Label x={x.fixtureLeft + fixtureWidth / 2} y={y - 11} anchor="middle">
            Căn hộ
          </Label>
        </g>
      ))}

      {arrowLevels.map(({ floor, y }) => {
        const middle = y - floorHeight * 0.55;
        return (
          <g key={floor.number}>
            <Arrow x={x.discharge} y={middle} direction="up" color={COLORS.discharge} />
            <Arrow x={x.supply} y={middle} direction="down" color={COLORS.supply} />
            <Arrow x={x.drain} y={middle} direction="down" color={COLORS.drain} />
          </g>
        );
      })}

      {floors
        .filter((level) => data.prvFloors.includes(level.floor.number))
        .map(({ floor, y }) => {
          const valveY = y - Math.max(31, floorHeight * 0.6);
          return (
            <g key={floor.number} data-part="prv">
              <Valve x={x.supply} y={valveY} color={COLORS.ink} />
              <Label x={x.supply + 12} y={valveY + 4}>
                Van giảm áp
              </Label>
            </g>
          );
        })}
    </g>
  );
}
