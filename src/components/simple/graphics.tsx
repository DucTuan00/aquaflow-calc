// Hình trang trí của giao diện: giọt nước, sóng nước và dải thành phố cuối khung Kết quả.
import Icon from '@ant-design/icons';
import type { CustomIconComponentProps } from '@ant-design/icons/lib/components/Icon';

type IconProps = Omit<Partial<CustomIconComponentProps>, 'ref'>;

const DropSvg = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C8 7.6 5 11.4 5 15a7 7 0 0 0 14 0c0-3.6-3-7.4-7-13z" />
  </svg>
);

const WaveSvg = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M3 7q3-3 6 0t6 0t6 0M3 12q3-3 6 0t6 0t6 0M3 17q3-3 6 0t6 0t6 0" />
  </svg>
);

export const DropIcon = (props: IconProps) => <Icon component={DropSvg} {...props} />;
export const WaveIcon = (props: IconProps) => <Icon component={WaveSvg} {...props} />;

const BUILDINGS: [x: number, y: number, width: number, height: number][] = [
  [96, 66, 26, 54],
  [126, 36, 34, 84],
  [164, 58, 22, 62],
  [192, 26, 38, 94],
  [234, 52, 28, 68],
  [266, 74, 22, 46],
];

export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 360 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 108q60-34 122-8t120-10t118 6v44H0z" fill="#dbe9fb" />
      {BUILDINGS.map(([x, y, width, height], index) => (
        <g key={x}>
          <rect x={x} y={y} width={width} height={height} rx="2" fill={index % 2 ? '#a9c9f3' : '#c3daf7'} />
          {Array.from({ length: Math.floor((height - 12) / 10) }, (_, floor) => (
            <path key={floor} d={`M${x + 5} ${y + 7 + floor * 10}h${width - 10}`} stroke="#eef5ff" strokeWidth="3" strokeDasharray="4 4" />
          ))}
        </g>
      ))}
      {[
        [56, 100, 9],
        [76, 106, 7],
        [304, 94, 11],
        [326, 106, 8],
      ].map(([x, y, r]) => (
        <g key={x}>
          <path d={`M${x} ${y}v20`} stroke="#6fb0a6" strokeWidth="2" />
          <ellipse cx={x} cy={y} rx={r} ry={r * 1.5} fill="#8ccbbd" />
        </g>
      ))}
      <path d="M0 116q45-10 90 0t90 0t90 0t90 0v24H0z" fill="#a5cdf5" />
      <path d="M0 128q45-10 90 0t90 0t90 0t90 0v12H0z" fill="#7fb4ee" />
    </svg>
  );
}
