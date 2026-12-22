import {
  DownloadOutlined,
  ExpandOutlined,
  PictureOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import { App, Button, Space, Tooltip } from 'antd';
import saveAs from 'file-saver';
import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import { type ReactZoomPanPinchRef, TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import type { Drawing } from './canvas';
import { SchematicSvg } from './SchematicSvg';
import { svgToBlob, svgToPng } from './svgUtils';

const MIN_SCALE = 0.1;
const MAX_SCALE = 8;
const PADDING = 8;
/** Lúc mở, chữ trên bản vẽ hiện ít nhất chừng này (px). */
const MIN_TEXT = 8;

interface Props {
  drawing: Drawing;
  /** Tên file xuất, không kèm phần mở rộng. */
  fileName: string;
  /** Nội dung bên trái thanh công cụ. */
  leading: ReactNode;
  /** Một dòng ghi chú giữa thanh công cụ và bản vẽ. */
  notice?: ReactNode;
}

/** Khung xem bản vẽ: kéo, phóng to, vừa màn hình, xuất PNG/SVG. */
export function WaterSchematic({ drawing, fileName: baseName, leading, notice }: Props) {
  const { width, height, shapes } = drawing;
  const minText = Math.min(...shapes.flatMap((shape) => (shape.kind === 'text' ? [shape.size] : [])));
  const { message } = App.useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  /** `whole` thu trọn bản vẽ; không thì bản vẽ cao được giữ cỡ chữ đọc được và hiện từ trên xuống. */
  const showDrawing = useCallback(
    (whole: boolean, animationTime = 0) => {
      const container = containerRef.current;
      const transform = transformRef.current;
      // Khung đang ẩn (tab khác) có kích thước 0: ResizeObserver sẽ gọi lại khi hiện.
      if (!container || !transform || !container.clientWidth || !container.clientHeight) return;
      const availableWidth = container.clientWidth - PADDING * 2;
      const availableHeight = container.clientHeight - PADDING * 2;
      const fit = Math.max(Math.min(availableWidth / width, availableHeight / height, MAX_SCALE), MIN_SCALE);
      const scale = whole ? fit : Math.max(fit, MIN_TEXT / minText);
      // Phần tràn khung thì canh về mép trên, mép trái.
      const centre = (space: number) => (space >= PADDING * 2 ? space / 2 : PADDING);
      const positionX = centre(container.clientWidth - width * scale);
      const positionY = centre(container.clientHeight - height * scale);
      void transform.setTransform(positionX, positionY, scale, animationTime);
    },
    [width, height, minText],
  );

  // Đặt lại khung nhìn lúc đầu, khi kích thước bản vẽ đổi và khi khung đổi kích thước.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => showDrawing(false));
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [showDrawing]);

  const fileName = (extension: string) => `${baseName}.${extension}`;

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

  const tool = (title: string, icon: ReactNode, onClick: () => void) => (
    <Tooltip title={title}>
      <Button aria-label={title} icon={icon} onClick={onClick} />
    </Tooltip>
  );

  return (
    <>
      <div className="schematic-bar">
        {leading}
        <Space.Compact>
          {tool('Phóng to', <ZoomInOutlined />, () => void transformRef.current?.zoomIn(0.25))}
          {tool('Thu nhỏ', <ZoomOutOutlined />, () => void transformRef.current?.zoomOut(0.25))}
          {tool('Vừa màn hình', <ExpandOutlined />, () => showDrawing(true, 200))}
          {tool('Xuất ảnh PNG', <PictureOutlined />, () => void exportPng())}
          {tool('Xuất SVG', <DownloadOutlined />, exportSvg)}
        </Space.Compact>
      </div>

      {notice}

      <div className={notice ? 'schematic with-notice' : 'schematic'} ref={containerRef}>
        <TransformWrapper
          ref={transformRef}
          minScale={MIN_SCALE}
          maxScale={MAX_SCALE}
          limitToBounds={false}
          // Mặc định của thư viện nhảy hơn 1 lần scale cho mỗi nấc cuộn chuột.
          wheel={{ step: 0.0015 }}
          doubleClick={{ disabled: true }}
          onInit={() => showDrawing(false)}
        >
          <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
            <SchematicSvg ref={svgRef} drawing={drawing} />
          </TransformComponent>
        </TransformWrapper>
      </div>
    </>
  );
}
