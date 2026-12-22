// Bản vẽ là danh sách hình thuần dữ liệu: một nơi dựng, dùng chung cho màn hình, PNG/SVG, Excel
// và kiểm tra tự động chữ đè/tràn khung.
import { estimateTextWidth } from './svgUtils';

export const COLORS = {
  ink: '#1f2933',
  muted: '#5b6773',
  wall: '#3e4c59',
  slab: '#c3ccd6',
  ground: '#8a6d3b',
  discharge: '#0a3d91',
  supply: '#2f9fe0',
  drain: '#b8600a',
  vent: '#7a8794',
  rain: '#0f766e',
  water: '#e3f2fd',
  waste: '#f6ead9',
  room: '#f4f6f8',
  white: '#ffffff',
} as const;

export const FONT_FAMILY = 'Arial, Helvetica, sans-serif';

/** Cỡ chữ đủ lớn để còn đọc được khi thu bản vẽ vừa màn hình 1440×900. */
export const FONT = { small: 12.5, base: 13, box: 14, title: 15 } as const;

export type Point = [number, number];
export type Anchor = 'start' | 'middle' | 'end';

export type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; stroke?: string; strokeWidth?: number }
  | { kind: 'line'; points: Point[]; color: string; width: number; dash?: string; pipe: boolean }
  | { kind: 'path'; d: string; fill: string; stroke?: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; stroke: string }
  | { kind: 'text'; x: number; y: number; text: string; size: number; color: string; bold: boolean; anchor: Anchor };

export type TextShape = Extract<Shape, { kind: 'text' }>;

export interface Drawing {
  title: string;
  width: number;
  height: number;
  shapes: Shape[];
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Khung bao ước lượng của một dòng chữ. */
export function textBox(shape: TextShape): Box {
  const width = estimateTextWidth(shape.text, shape.size, shape.bold);
  const x0 = shape.anchor === 'start' ? shape.x : shape.anchor === 'end' ? shape.x - width : shape.x - width / 2;
  return { x0, x1: x0 + width, y0: shape.y - shape.size * 0.8, y1: shape.y + shape.size * 0.2 };
}

export class Canvas {
  readonly shapes: Shape[] = [];

  rect(x: number, y: number, w: number, h: number, fill: string, stroke?: string, strokeWidth = 1.5) {
    this.shapes.push({ kind: 'rect', x, y, w, h, fill, stroke, strokeWidth });
  }

  /** Đường ống: chữ không được nằm đè lên. */
  pipe(points: Point[], color: string, width = 3, dash?: string) {
    this.shapes.push({ kind: 'line', points, color, width, dash, pipe: true });
  }

  /** Nét kết cấu (sàn, mặt đất, khung). */
  line(points: Point[], color: string, width = 1, dash?: string) {
    this.shapes.push({ kind: 'line', points, color, width, dash, pipe: false });
  }

  circle(cx: number, cy: number, r: number, stroke: string, fill: string = COLORS.white) {
    this.shapes.push({ kind: 'circle', cx, cy, r, fill, stroke });
  }

  path(d: string, fill: string, stroke?: string) {
    this.shapes.push({ kind: 'path', d, fill, stroke });
  }

  text(x: number, y: number, text: string, options: { size?: number; color?: string; bold?: boolean; anchor?: Anchor } = {}) {
    const { size = FONT.base, color = COLORS.ink, bold = false, anchor = 'start' } = options;
    this.shapes.push({ kind: 'text', x, y, text, size, color, bold, anchor });
  }

  /** Bơm: vòng tròn có tam giác chỉ chiều đẩy. */
  pump(cx: number, cy: number, color: string) {
    this.circle(cx, cy, 10, color);
    this.path(`M ${cx} ${cy - 7} L ${cx + 6} ${cy + 4} L ${cx - 6} ${cy + 4} Z`, color);
  }
}
