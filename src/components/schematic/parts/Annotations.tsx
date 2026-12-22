import type { ReactNode } from 'react';
import type { SchematicLayout } from '../svgUtils';
import { formatElevation, wrapText } from '../svgUtils';
import { Arrow, COLORS, Label, Pipe, Valve } from './primitives';

const LEGEND_ROW = 24;

/** Tên tầng và cao độ ở cột bên trái. */
function Elevations({ layout, roofElevation }: { layout: SchematicLayout; roofElevation: number }) {
  const marks = [
    ...layout.levels.map(({ floor, y }) => ({ name: floor.label, elevation: floor.elevation, y })),
    { name: 'Mái', elevation: roofElevation, y: layout.roofY },
  ];

  return (
    <g>
      {marks.map(({ name, elevation, y }) => (
        <g key={name}>
          <Label x={18} y={y - 18} bold>
            {name}
          </Label>
          <Label x={18} y={y - 5} color={COLORS.muted}>
            {formatElevation(elevation)}
          </Label>
          <path d={`M 122 ${y - 8} L 134 ${y - 8} L 128 ${y - 1} Z`} fill="none" stroke={COLORS.wall} />
        </g>
      ))}
      <Label x={18} y={layout.bottomY + 60} color={COLORS.muted}>
        Hạ tầng ngầm
      </Label>
    </g>
  );
}

function Legend({ layout, showValve }: { layout: SchematicLayout; showValve: boolean }) {
  const { sideLeft, sideRight } = layout.x;
  const top = 20;
  const symbolX = sideLeft + 14;
  const textX = sideLeft + 58;

  const line = (color: string, width: number) => (y: number) => (
    <Pipe d={`M ${symbolX} ${y} H ${symbolX + 32}`} color={color} width={width} />
  );
  const items: { text: string; symbol: (y: number) => ReactNode }[] = [
    { text: 'Ống đẩy lên bể mái', symbol: line(COLORS.discharge, 4.5) },
    { text: 'Trục và nhánh cấp nước', symbol: line(COLORS.supply, 4) },
    { text: 'Trục và nhánh thoát nước', symbol: line(COLORS.drain, 4) },
    {
      text: 'Bơm (LV: làm việc, DP: dự phòng)',
      symbol: (y) => (
        <g>
          <circle cx={symbolX + 16} cy={y} r={9} fill={COLORS.white} stroke={COLORS.ink} strokeWidth={1.5} />
          <path d={`M ${symbolX + 16} ${y - 9} L ${symbolX + 8} ${y + 4.5} L ${symbolX + 24} ${y + 4.5} Z`} fill={COLORS.discharge} />
        </g>
      ),
    },
    ...(showValve
      ? [{ text: 'Van giảm áp', symbol: (y: number) => <Valve x={symbolX + 16} y={y} color={COLORS.ink} /> }]
      : []),
    { text: 'Chiều dòng chảy', symbol: (y) => <Arrow x={symbolX + 16} y={y} direction="right" color={COLORS.ink} /> },
  ];

  return (
    <g>
      <rect
        x={sideLeft}
        y={top}
        width={sideRight - sideLeft}
        height={36 + items.length * LEGEND_ROW}
        fill={COLORS.white}
        stroke={COLORS.wall}
      />
      <Label x={sideLeft + 14} y={top + 22} bold size={12}>
        CHÚ GIẢI
      </Label>
      {items.map((item, index) => {
        const y = top + 44 + index * LEGEND_ROW;
        return (
          <g key={item.text}>
            {item.symbol(y)}
            <Label x={textX} y={y + 4}>
              {item.text}
            </Label>
          </g>
        );
      })}
    </g>
  );
}

function TitleBlock({ layout, projectName }: { layout: SchematicLayout; projectName: string }) {
  const { sideLeft, sideRight } = layout.x;
  const width = sideRight - sideLeft;
  const height = 116;
  const top = layout.height - height - 12;
  const nameLines = wrapText(projectName, width - 24, 13, 2, true);

  return (
    <g>
      <clipPath id="schematic-title-clip">
        <rect x={sideLeft} y={top} width={width} height={height} />
      </clipPath>
      <rect x={sideLeft} y={top} width={width} height={height} fill={COLORS.white} stroke={COLORS.wall} strokeWidth={2} />
      <line x1={sideLeft} x2={sideRight} y1={top + 62} y2={top + 62} stroke={COLORS.wall} />
      <g clipPath="url(#schematic-title-clip)">
        <Label x={sideLeft + 12} y={top + 18} size={10} color={COLORS.muted}>
          DỰ ÁN
        </Label>
        {nameLines.map((text, index) => (
          <Label key={index} x={sideLeft + 12} y={top + 36 + index * 17} size={13} bold>
            {text}
          </Label>
        ))}
        <Label x={sideLeft + 12} y={top + 82}>
          Sơ đồ nguyên lý cấp thoát nước – bản demo
        </Label>
        <Label x={sideLeft + 12} y={top + 102} size={10} color={COLORS.muted}>
          Không theo tỷ lệ
        </Label>
      </g>
    </g>
  );
}

/** Ghi chú kỹ thuật: cao độ, chú giải màu và khung tên. */
export function Annotations({
  layout,
  roofElevation,
  projectName,
  showValve,
}: {
  layout: SchematicLayout;
  roofElevation: number;
  projectName: string;
  showValve: boolean;
}) {
  return (
    <g>
      <Elevations layout={layout} roofElevation={roofElevation} />
      <Legend layout={layout} showValve={showValve} />
      <TitleBlock layout={layout} projectName={projectName} />
    </g>
  );
}
