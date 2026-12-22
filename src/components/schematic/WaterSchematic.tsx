import {
  DownloadOutlined,
  ExpandOutlined,
  PictureOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import { App, Button, Space, Tooltip } from 'antd';
import saveAs from 'file-saver';
import { forwardRef, type ReactNode, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { type ReactZoomPanPinchRef, TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import type { SchematicData } from '../../types/waterSystem';
import { Annotations } from './parts/Annotations';
import { FloorStack } from './parts/FloorStack';
import { PumpStation } from './parts/PumpStation';
import { COLORS, FONT_FAMILY } from './parts/primitives';
import { Risers } from './parts/Risers';
import { RoofTank } from './parts/RoofTank';
import { SepticTank } from './parts/SepticTank';
import { UndergroundTank } from './parts/UndergroundTank';
import { computeSchematicLayout, svgToBlob, svgToPng } from './svgUtils';

const MIN_SCALE = 0.1;
const MAX_SCALE = 8;
/** Chừa chỗ cho thanh công cụ để nó không che bản vẽ khi "Vừa màn hình". */
const TOOLBAR_SPACE = 46;
const PADDING = 8;

interface WaterSchematicProps {
  data: SchematicData;
  exportDisabled: boolean;
}

export const WaterSchematic = forwardRef<SVGSVGElement, WaterSchematicProps>(function WaterSchematic(
  { data, exportDisabled },
  ref,
) {
  const { message } = App.useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  useImperativeHandle(ref, () => svgRef.current!, []);

  const layout = useMemo(() => computeSchematicLayout(data), [data]);
  const { width, height } = layout;

  const fitToScreen = useCallback(
    (animationTime = 0) => {
      const container = containerRef.current;
      const transform = transformRef.current;
      // Khung đang ẩn (tab khác) có kích thước 0: ResizeObserver sẽ gọi lại khi hiện.
      if (!container || !transform || !container.clientWidth || !container.clientHeight) return;
      const availableWidth = container.clientWidth - PADDING * 2;
      const availableHeight = container.clientHeight - TOOLBAR_SPACE - PADDING;
      const scale = Math.max(
        Math.min(availableWidth / width, availableHeight / height, MAX_SCALE),
        MIN_SCALE,
      );
      const positionX = (container.clientWidth - width * scale) / 2;
      const positionY = TOOLBAR_SPACE + (availableHeight - height * scale) / 2;
      void transform.setTransform(positionX, positionY, scale, animationTime);
    },
    [width, height],
  );

  // Tự vừa màn hình lúc đầu, khi số tầng đổi và khi khung đổi kích thước.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitToScreen());
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [fitToScreen]);

  const fileName = (extension: string) => `so-do-nguyen-ly.${extension}`;

  const exportPng = async () => {
    try {
      const png = await svgToPng(svgRef.current!);
      saveAs(png.blob, fileName('png'));
      message.success('Đã xuất ảnh PNG');
    } catch (error) {
      console.error(error);
      message.error('Xuất ảnh PNG thất bại');
    }
  };

  const exportSvg = () => {
    saveAs(svgToBlob(svgRef.current!), fileName('svg'));
    message.success('Đã xuất file SVG');
  };

  const tool = (title: string, icon: ReactNode, onClick: () => void, disabled = false) => (
    <Tooltip title={title}>
      <Button aria-label={title} icon={icon} onClick={onClick} disabled={disabled} />
    </Tooltip>
  );

  return (
    <div className="schematic" ref={containerRef}>
      <Space.Compact className="schematic-toolbar">
        {tool('Phóng to', <ZoomInOutlined />, () => void transformRef.current?.zoomIn(0.25))}
        {tool('Thu nhỏ', <ZoomOutOutlined />, () => void transformRef.current?.zoomOut(0.25))}
        {tool('Vừa màn hình', <ExpandOutlined />, () => fitToScreen(200))}
        {tool('Xuất ảnh PNG', <PictureOutlined />, () => void exportPng(), exportDisabled)}
        {tool('Xuất SVG', <DownloadOutlined />, exportSvg, exportDisabled)}
      </Space.Compact>

      <TransformWrapper
        ref={transformRef}
        minScale={MIN_SCALE}
        maxScale={MAX_SCALE}
        limitToBounds={false}
        // Mặc định của thư viện nhảy hơn 1 lần scale cho mỗi nấc cuộn chuột.
        wheel={{ step: 0.0015 }}
        doubleClick={{ disabled: true }}
        onInit={() => fitToScreen()}
      >
        <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
          <svg
            ref={svgRef}
            xmlns="http://www.w3.org/2000/svg"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            fontFamily={FONT_FAMILY}
            role="img"
            aria-label="Sơ đồ nguyên lý cấp thoát nước"
          >
            <rect x={0} y={0} width={width} height={height} fill={COLORS.white} />
            <FloorStack layout={layout} />
            <RoofTank layout={layout} volume={data.roofTankVolume} />
            <UndergroundTank layout={layout} volume={data.undergroundTankVolume} />
            <SepticTank layout={layout} volume={data.septicVolume} />
            <PumpStation layout={layout} flow={data.pumpFlow} head={data.pumpHead} power={data.pumpPower} />
            <Risers data={data} layout={layout} />
            <Annotations
              layout={layout}
              roofElevation={data.roofElevation}
              projectName={data.projectName}
              showValve={data.prvFloors.length > 0}
            />
          </svg>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
});
