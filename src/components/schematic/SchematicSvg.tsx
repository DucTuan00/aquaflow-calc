// Vẽ danh sách hình thành SVG. Style đặt bằng thuộc tính để ảnh xuất ra giống màn hình.
import { forwardRef } from 'react';
import { COLORS, FONT_FAMILY, type Drawing, type Shape } from './canvas';
import { TITLE } from './parts/frame';

function ShapeView({ shape }: { shape: Shape }) {
  switch (shape.kind) {
    case 'rect':
      return <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth} />;
    case 'line':
      return (
        <polyline
          points={shape.points.map((point) => point.join(',')).join(' ')}
          fill="none"
          stroke={shape.color}
          strokeWidth={shape.width}
          strokeDasharray={shape.dash}
          strokeLinejoin="round"
          data-pipe={shape.pipe || undefined}
        />
      );
    case 'circle':
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} stroke={shape.stroke} strokeWidth={1.8} />;
    case 'path':
      return <path d={shape.d} fill={shape.fill} stroke={shape.stroke} strokeWidth={1.6} />;
    case 'text':
      return (
        <text x={shape.x} y={shape.y} fontSize={shape.size} fill={shape.color} fontWeight={shape.bold ? 'bold' : 'normal'} textAnchor={shape.anchor}>
          {shape.text}
        </text>
      );
  }
}

export const SchematicSvg = forwardRef<SVGSVGElement, { drawing: Drawing }>(function SchematicSvg({ drawing }, ref) {
  const { width, height, shapes } = drawing;
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fontFamily={FONT_FAMILY}
      role="img"
      aria-label={TITLE}
    >
      <rect x={0} y={0} width={width} height={height} fill={COLORS.white} />
      {shapes.map((shape, index) => (
        <ShapeView key={index} shape={shape} />
      ))}
    </svg>
  );
});
