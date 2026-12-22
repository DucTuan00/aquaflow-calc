/** Màu và hình cơ bản. Mọi style là thuộc tính SVG để ảnh xuất ra giống màn hình. */
export const COLORS = {
  ink: '#1f2933',
  muted: '#5b6773',
  wall: '#3e4c59',
  slab: '#9aa5b1',
  basementFill: '#eef1f4',
  discharge: '#0a3d91',
  supply: '#2f9fe0',
  drain: '#b8600a',
  water: '#cfe8fb',
  waste: '#f3e2cf',
  white: '#ffffff',
} as const;

export const FONT_FAMILY = 'Arial, Helvetica, sans-serif';

export type Direction = 'up' | 'down' | 'left' | 'right';

const ARROW_ANGLE: Record<Direction, number> = { right: 0, down: 90, left: 180, up: 270 };

/** Mũi tên chỉ hướng dòng chảy, tâm tại (x, y). */
export function Arrow({ x, y, direction, color }: { x: number; y: number; direction: Direction; color: string }) {
  return (
    <path
      d="M 6 0 L -4 -5 L -4 5 Z"
      fill={color}
      transform={`translate(${x} ${y}) rotate(${ARROW_ANGLE[direction]})`}
    />
  );
}

export function Pipe({ d, color, width = 3 }: { d: string; color: string; width?: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />;
}

interface LabelProps {
  x: number;
  y: number;
  children: string;
  size?: number;
  color?: string;
  bold?: boolean;
  anchor?: 'start' | 'middle' | 'end';
}

export function Label({ x, y, children, size = 11, color = COLORS.ink, bold, anchor = 'start' }: LabelProps) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} fontWeight={bold ? 'bold' : 'normal'} textAnchor={anchor}>
      {children}
    </text>
  );
}

/** Ký hiệu van (hai tam giác đối đỉnh) trên ống đứng. */
export function Valve({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <path
      d={`M ${x - 7} ${y - 6} L ${x + 7} ${y - 6} L ${x - 7} ${y + 6} L ${x + 7} ${y + 6} Z`}
      fill={COLORS.white}
      stroke={color}
      strokeWidth={1.6}
    />
  );
}
