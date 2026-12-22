import { formatNumber } from '../../format';
import type { SchematicLayout } from '../svgUtils';
import { COLORS, Label } from './primitives';

export function RoofTank({ layout, volume }: { layout: SchematicLayout; volume: number }) {
  // Căn giữa theo trục cấp; chân bể tránh các nhãn DN bên dưới.
  const left = 248;
  const width = 224;
  const top = 34;
  const height = 86;
  const center = left + width / 2;

  return (
    <g>
      <rect x={left} y={top + 18} width={width} height={height - 18} fill={COLORS.water} />
      <line x1={left} x2={left + width} y1={top + 18} y2={top + 18} stroke={COLORS.supply} strokeWidth={1.2} />
      <rect x={left} y={top} width={width} height={height} fill="none" stroke={COLORS.wall} strokeWidth={2} />
      {/* Chân bể đặt trên sàn mái */}
      {[left + 10, left + width - 10].map((legX) => (
        <line key={legX} x1={legX} x2={legX} y1={top + height} y2={layout.roofY} stroke={COLORS.wall} strokeWidth={3} />
      ))}
      <Label x={center} y={top + 46} anchor="middle" bold size={12}>
        BỂ NƯỚC MÁI
      </Label>
      <Label x={center} y={top + 66} anchor="middle" size={12}>
        {`V = ${formatNumber(volume, 2)} m³`}
      </Label>
    </g>
  );
}
