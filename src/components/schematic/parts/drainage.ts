// Thoát nước: trục điển hình, thông hơi, thoát mưa và nơi xả.
import type { DrainDestination, SchematicData } from '../../../types/waterSystem';
import { COLORS, type Canvas } from '../canvas';
import { wrapText } from '../svgUtils';
import { MISSING, show, type Building } from './shared';

export const STACK_WIDTH = 90;
const VENT_WIDTH = 76;
const RAIN_WIDTH = 100;
const OUTLET_WIDTH = 100;
const OUTLET_GAP = 8;

type Outlet = DrainDestination | 'rain';

/** Cao độ ống xả ngang của từng nơi xả, tính từ đáy công trình. */
const RUN_OFFSET: Record<Outlet, number> = { septic: 16, grease: 30, sewer: 44, rain: 58 };

const shortStackName = (name: string) => {
  const short = name
    .replace(/^\s*ống đứng\s*/i, '')
    .replace(/\s*trục điển hình\s*$/i, '')
    .trim();
  return short ? short[0].toUpperCase() + short.slice(1) : 'Trục thoát';
};

const diameterText = (value: number | null) => (value === null ? `D ${MISSING}` : `D${show(value, 0)}`);

function outletsOf(data: SchematicData): Outlet[] {
  const used = new Set<Outlet>(data.stacks.map((stack) => stack.destination));
  return [...(['septic', 'grease', 'sewer'] as const).filter((outlet) => used.has(outlet)), 'rain'];
}

/** Bề rộng khu thoát nước theo số trục. */
export function drainageWidth(data: SchematicData): number {
  const columns = data.stacks.length * STACK_WIDTH + (data.vents.length > 0 ? VENT_WIDTH : 0) + RAIN_WIDTH;
  return Math.max(columns, outletsOf(data).length * (OUTLET_WIDTH + OUTLET_GAP));
}

export function drawDrainage(canvas: Canvas, data: SchematicData, building: Building, startX: number) {
  const { levels, roofY, baseY } = building;
  const aboveGround = levels.filter((level) => level.floor > 0);
  const outlets = outletsOf(data);
  const outletTop = baseY + 70;
  const outletX = (outlet: Outlet) => startX + outlets.indexOf(outlet) * (OUTLET_WIDTH + OUTLET_GAP) + OUTLET_WIDTH / 2;
  const stackX = (index: number) => startX + index * STACK_WIDTH + 26;
  const ventX = startX + data.stacks.length * STACK_WIDTH + 14;
  const rainX = ventX + (data.vents.length > 0 ? VENT_WIDTH : 0);

  const drop = (x: number, top: number, outlet: Outlet, color: string) => {
    const runY = baseY + RUN_OFFSET[outlet];
    canvas.pipe([[x, top], [x, runY], [outletX(outlet), runY], [outletX(outlet), outletTop]], color);
  };

  data.stacks.forEach((stack, index) => {
    const x = stackX(index);
    drop(x, roofY + 6, stack.destination, COLORS.drain);
    for (const level of aboveGround) canvas.pipe([[x - 18, level.mid - 2], [x, level.mid + 5]], COLORS.drain, 2);
    const lines = wrapText(shortStackName(stack.name), STACK_WIDTH - 12, 11, 2, true);
    lines.forEach((line, i) => canvas.text(x - 20, 188 + i * 14 - (lines.length - 1) * 14, line, { bold: true }));
    canvas.text(x - 20, 202, diameterText(stack.diameter));
  });

  if (data.vents.length > 0) {
    // Ống thông hơi nối đỉnh các trục và vươn lên khỏi mái.
    canvas.pipe([[ventX, aboveGround[aboveGround.length - 1].mid], [ventX, 222]], COLORS.vent, 2, '6 4');
    canvas.line([[ventX - 7, 222], [ventX + 7, 222]], COLORS.vent, 2);
    if (data.stacks.length > 0) canvas.pipe([[stackX(0), roofY + 6], [ventX, roofY + 6]], COLORS.vent, 2, '6 4');
    canvas.text(ventX - 8, 188, 'Thông hơi', { bold: true });
    data.vents.slice(0, 2).forEach((vent, i) => canvas.text(ventX - 8, 202 + i * 13, diameterText(vent.diameter)));
  }

  const rain = rainX + 20;
  canvas.path(`M ${rain - 9} ${roofY - 9} L ${rain + 9} ${roofY - 9} L ${rain} ${roofY} Z`, COLORS.white, COLORS.rain);
  drop(rain, roofY, 'rain', COLORS.rain);
  canvas.text(rain - 26, 174, 'Thoát mưa mái', { bold: true });
  if (data.storm.length === 0) canvas.text(rain - 26, 188, MISSING);
  data.storm.slice(0, 3).forEach((item, i) => canvas.text(rain - 26, 188 + i * 13, `${show(item.count, 0)} ống D${item.dn}`));

  for (const outlet of outlets) {
    const x = outletX(outlet);
    const [title, detail] = {
      septic: ['Bể tự hoại', data.septicVolume === null ? MISSING : `${show(data.septicVolume)} m³`],
      grease: ['Bể tách mỡ', data.greaseVolume === null ? MISSING : `${show(data.greaseVolume)} m³`],
      sewer: ['Cống thải', 'ngoài nhà'],
      rain: ['Cống thoát mưa', 'ngoài nhà'],
    }[outlet];
    canvas.rect(x - OUTLET_WIDTH / 2, outletTop, OUTLET_WIDTH, 52, outlet === 'rain' ? COLORS.room : COLORS.waste, COLORS.wall);
    canvas.text(x, outletTop + 22, title, { bold: true, anchor: 'middle' });
    canvas.text(x, outletTop + 40, detail, { anchor: 'middle' });
  }
}
