// Dựng ảnh sơ đồ để nhúng vào Excel, kể cả khi người dùng chưa mở trang sơ đồ.
import { createRef } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { Calculation } from '../../engine/calculations';
import type { ProjectInput } from '../../types/waterSystem';
import { buildDrawing } from './layout';
import { type DrawingKind, DRAWINGS } from './parts/frame';
import { buildSchematicData, missingFloorFields } from './schematicData';
import { SchematicSvg } from './SchematicSvg';
import { svgToPng, type PngImage } from './svgUtils';

/** Ảnh hai sơ đồ cấp và thoát; undefined khi chưa đủ số tầng để vẽ. */
export async function renderSchematicImages(input: ProjectInput, calculation: Calculation): Promise<PngImage[] | undefined> {
  const data = buildSchematicData(input, calculation);
  if (missingFloorFields(data).length > 0) return undefined;

  const root = createRoot(document.createElement('div'));
  const svg = createRef<SVGSVGElement>();
  const images: PngImage[] = [];
  try {
    for (const kind of Object.keys(DRAWINGS) as DrawingKind[]) {
      flushSync(() => root.render(<SchematicSvg ref={svg} drawing={buildDrawing(data, kind)} />));
      images.push(await svgToPng(svg.current!));
    }
    return images;
  } finally {
    root.unmount();
  }
}
