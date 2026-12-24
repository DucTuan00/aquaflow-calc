// Thoát nước: trục đứng theo C.5, thông hơi, ống kiểm tra, thoát mưa, hố bơm thoát sàn hầm và nơi xả.
import type { DrainDestination, SchematicData, SchematicStack } from '../../../types/waterSystem';
import { COLORS, FONT, type Canvas } from '../canvas';
import { wrapText } from '../svgUtils';
import { MISSING, show, type Building, type Level } from './shared';

/** Sàn mái: chừa chỗ phía trên cho tên trục, ống vượt mái và ống mưa. */
export const DRAINAGE_ROOF_Y = 124;
/** Khoảng từ đáy công trình tới khung tên khi không có tầng hầm. */
export const DRAINAGE_UNDERGROUND = 232;
/** Chiều cao tầng hầm 1 khi có hầm để chứa bể tự hoại, bể tách mỡ và hố ga ngoài nhà. */
export const B1_HEIGHT = 160;
/** Khoảng từ đáy tầng hầm sâu nhất tới khung tên: 2 hố bơm thoát sàn hầm và ghi chú. */
export const DRAINAGE_UNDERGROUND_BASEMENT = 104;
/** Trục thoát đầu tiên, bên phải cột cao độ. */
const START = 184;
const STACK_WIDTH = 112;
const VENT_WIDTH = 108;
const RAIN_WIDTH = 130;
const OUTLET_WIDTH = 126;
const OUTLET_GAP = 10;
const OUTLET_STEP = OUTLET_WIDTH + OUTLET_GAP;
const MANHOLE_WIDTH = 200;
const BASEMENT_MANHOLE_WIDTH = 180;
const SUMP_BOX_WIDTH = 56;
const SUMP_GAP = 12;
const SUMP_WIDTH = SUMP_BOX_WIDTH * 2 + SUMP_GAP;
const SUMP_HEIGHT = 20;
const RAIN_BOX_WIDTH = 150;
const BOX_HEIGHT = 52;
/** Cao độ hàng bể xử lý và hàng hố ga khi không có hầm, tính từ đáy công trình. */
const TANK_ROW = 78;
const MANHOLE_ROW = 156;
/** Ống thông hơi vươn khỏi mái (vẽ tượng trưng cho 0,7 m). */
const ABOVE_ROOF = 14;
/** Nhà dưới số tầng này không có ống đứng thông hơi, ống thoát tự kéo vượt mái. */
const VENT_STACK_FROM = 5;
/** Cứ chừng này tầng ống thông hơi nối với ống đứng thoát một lần. */
const VENT_TIE_EVERY = 5;
const INSPECTION_EVERY = 3;
/** Nhà trên số tầng này thì đặt ống kiểm tra cách nhau `INSPECTION_EVERY` tầng. */
const INSPECTION_ABOVE = 5;

/**
 * Thứ tự nơi xả từ trái sang. Trục đứng xếp theo đúng thứ tự này và ống xả ngang của nơi đứng sau
 * đi thấp hơn, nên không ống nào cắt ống đi nơi khác, dù người dùng khai trục theo thứ tự nào.
 */
const OUTLET_ORDER: readonly DrainDestination[] = ['septic', 'grease', 'sewer'];
/** Cao độ ống xả ngang của từng nơi xả khi không có hầm, tính từ đáy công trình. */
const RUN_OFFSET: Record<DrainDestination | 'rain', number> = { septic: 16, grease: 32, sewer: 48, rain: 64 };
/** Cao độ ống xả ngang gom dưới trần Hầm 1 (tính từ trần Hầm 1). */
const B1_RUN_OFFSET: Record<DrainDestination, number> = { septic: 28, grease: 42, sewer: 56 };

const shortStackName = (name: string) => {
  const short = name
    .replace(/^\s*ống đứng\s*/i, '')
    .replace(/\s*trục điển hình\s*$/i, '')
    .trim();
  return short ? short[0].toUpperCase() + short.slice(1) : 'Trục thoát';
};

const diameterText = (value: number | null) => (value === null ? `D ${MISSING}` : `D${show(value, 0)}`);

const hasVentStack = (data: SchematicData) => data.floors! >= VENT_STACK_FROM;

export interface DrainageGeometry {
  startX: number;
  hasBasement: boolean;
  /** Nơi xả đang được dùng, theo thứ tự từ trái sang. */
  outlets: DrainDestination[];
  stacks: SchematicStack[];
  ventX: number;
  rainX: number;
  /** Vị trí bể tự hoại và bể tách mỡ khi có tầng hầm. */
  septicBoxX: number | null;
  greaseBoxX: number | null;
  /** Hố ga thoát nước thải; null khi không có gì đổ vào. */
  manhole: { x: number; width: number } | null;
  /** Vùng 2 hố bơm thoát sàn hầm; null khi không có tầng hầm. */
  sumpX: number | null;
  rainBoxX: number;
  /** Mép phải của cả khu thoát nước. */
  right: number;
}

export function drainageGeometry(data: SchematicData): DrainageGeometry {
  const hasBasement = data.basements! > 0;
  const startX = START;
  const stacks = [...data.stacks].sort((a, b) => OUTLET_ORDER.indexOf(a.destination) - OUTLET_ORDER.indexOf(b.destination));
  const outlets = OUTLET_ORDER.filter((outlet) => stacks.some((stack) => stack.destination === outlet));
  const stackX = (index: number) => startX + index * STACK_WIDTH + 26;
  const ventX = startX + stacks.length * STACK_WIDTH + 14;

  if (!hasBasement) {
    const rainX = ventX + (hasVentStack(data) ? VENT_WIDTH : 0) + 20;
    const manhole = outlets.length > 0 ? { x: startX, width: Math.max(outlets.length * OUTLET_STEP - OUTLET_GAP, MANHOLE_WIDTH) } : null;
    // Hố ga mưa nằm ngay dưới ống mưa nếu được, không thì sát hố ga nước thải.
    const rainBoxX = Math.max(manhole ? manhole.x + manhole.width + OUTLET_GAP : startX, rainX - RAIN_BOX_WIDTH / 2);
    const right = Math.max(rainX + RAIN_WIDTH - 20, rainBoxX + RAIN_BOX_WIDTH);
    return { startX, hasBasement, outlets, stacks, ventX, rainX, septicBoxX: null, greaseBoxX: null, manhole, sumpX: null, rainBoxX, right };
  }

  const hasSeptic = outlets.includes('septic');
  const hasGrease = outlets.includes('grease');
  const septicBoxX = hasSeptic ? startX : null;
  const firstGreaseIndex = stacks.findIndex((stack) => stack.destination === 'grease');
  const greaseBoxX =
    hasGrease && firstGreaseIndex >= 0
      ? Math.max(hasSeptic ? septicBoxX! + OUTLET_STEP : startX, stackX(firstGreaseIndex) - 26)
      : null;

  const lastTankRight = hasGrease
    ? greaseBoxX! + OUTLET_WIDTH
    : hasSeptic
      ? septicBoxX! + OUTLET_WIDTH
      : startX - OUTLET_GAP;
  const lastStackX = stacks.length > 0 ? stackX(stacks.length - 1) : startX - 24;
  const manholeX = Math.max(lastTankRight + OUTLET_GAP, lastStackX + 24);
  const manhole = { x: manholeX, width: BASEMENT_MANHOLE_WIDTH };
  const sumpX = manhole.x + manhole.width + 20;
  const rainX = Math.max(ventX + (hasVentStack(data) ? VENT_WIDTH : 0) + 20, sumpX + SUMP_WIDTH + 20 + RAIN_BOX_WIDTH / 2);
  const rainBoxX = Math.max(sumpX + SUMP_WIDTH + 20, rainX - RAIN_BOX_WIDTH / 2);
  const right = Math.max(rainX + RAIN_WIDTH - 20, rainBoxX + RAIN_BOX_WIDTH);
  return { startX, hasBasement, outlets, stacks, ventX, rainX, septicBoxX, greaseBoxX, manhole, sumpX, rainBoxX, right };
}

export function drainageNotes(data: SchematicData): string[] {
  return !hasVentStack(data) && data.vents.length > 0
    ? ['Nhà dưới 5 tầng không vẽ ống đứng thông hơi: trục thông hơi khai ở C.5 không thể hiện trên hình.']
    : [];
}

/** Đầu ống thông hơi trên mái. */
function cap(canvas: Canvas, x: number, y: number, color: string) {
  canvas.line([[x - 7, y], [x + 7, y]], color, 2);
}

/** Ký hiệu ống kiểm tra gắn bên phải ống đứng. */
export function drawInspection(canvas: Canvas, x: number, y: number) {
  canvas.rect(x + 2, y, 6, 7, COLORS.white, COLORS.drain, 1.5);
}

/** Tầng đặt ống kiểm tra: dưới cùng, trên cùng và, với nhà trên 5 tầng, cách nhau 3 tầng. */
function inspectionFloors(floors: number): Set<number> {
  const result = new Set([1, floors]);
  if (floors > INSPECTION_ABOVE) for (let floor = 1; floor <= floors; floor += INSPECTION_EVERY) result.add(floor);
  return result;
}

/** Tầng ống thông hơi nối ngang với ống đứng thoát: đỉnh, mỗi 5 tầng và tầng 1. */
function ventTieFloors(floors: number): Set<number> {
  const result = new Set([1]);
  for (let floor = floors; floor >= 1; floor -= VENT_TIE_EVERY) result.add(floor);
  return result;
}

function drawVentStack(canvas: Canvas, data: SchematicData, above: Level[], roofY: number, geometry: DrainageGeometry, stackXs: number[]) {
  const { ventX } = geometry;
  const ties = ventTieFloors(data.floors!);
  const tied = above.filter((level) => ties.has(level.floor));
  const tieY = (level: Level) => level.top + 4;

  canvas.pipe([[ventX, tieY(tied[tied.length - 1])], [ventX, roofY - ABOVE_ROOF]], COLORS.vent, 2, '6 4');
  cap(canvas, ventX, roofY - ABOVE_ROOF, COLORS.vent);
  if (stackXs.length > 0) {
    for (const level of tied) {
      canvas.pipe([[stackXs[0], tieY(level)], [ventX, tieY(level)]], COLORS.vent, 2, '6 4');
      // Chấm nối: ống ngang đi qua trục nào cũng là nối vào trục đó.
      for (const x of stackXs) canvas.circle(x, tieY(level), 3, COLORS.vent, COLORS.vent);
    }
  }

  canvas.text(ventX - 8, roofY - 58, 'Thông hơi', { bold: true });
  const diameters = data.vents.length > 0 ? data.vents.slice(0, 2).map((vent) => diameterText(vent.diameter)) : [`D ${MISSING}`];
  diameters.forEach((text, i) => canvas.text(ventX - 8, roofY - 41 + i * 16, text));
  canvas.text(ventX + 9, roofY - 5, 'Vượt mái 0,7 m', { size: FONT.small });
}

/** 2 hố bơm thoát sàn hầm ở sàn tầng hầm sâu nhất, mỗi hố 2 bơm luân phiên đẩy lên trần hầm 1. */
function drawSumps(canvas: Canvas, building: Building, b1: Level, manhole: { x: number; width: number }, sumpX: number) {
  const { baseY } = building;
  const tankTop = b1.bottom - BOX_HEIGHT;
  const manholeRight = manhole.x + manhole.width;

  const pit1X = sumpX;
  const pit2X = sumpX + SUMP_BOX_WIDTH + SUMP_GAP;
  // Viền hố dùng màu tường (không dùng màu ống thoát) để chú giải không nhầm là ống kiểm tra.
  canvas.rect(pit1X, baseY, SUMP_BOX_WIDTH, SUMP_HEIGHT, COLORS.waste, COLORS.wall);
  for (const offset of [18, 38]) canvas.circle(pit1X + offset, baseY + SUMP_HEIGHT / 2, 5, COLORS.drain);
  canvas.rect(pit2X, baseY, SUMP_BOX_WIDTH, SUMP_HEIGHT, COLORS.waste, COLORS.wall);
  for (const offset of [18, 38]) canvas.circle(pit2X + offset, baseY + SUMP_HEIGHT / 2, 5, COLORS.drain);

  const p1x = pit1X + SUMP_BOX_WIDTH / 2;
  const p2x = pit2X + SUMP_BOX_WIDTH / 2;
  // Hố 1 đi thấp hơn (b1.top + 24) và vào bên phải hơn; hố 2 đi cao hơn (b1.top + 12) để không cắt nhau.
  canvas.pipe([[p1x, baseY], [p1x, b1.top + 24], [manholeRight - 18, b1.top + 24], [manholeRight - 18, tankTop]], COLORS.drain);
  canvas.pipe([[p2x, baseY], [p2x, b1.top + 12], [manholeRight - 36, b1.top + 12], [manholeRight - 36, tankTop]], COLORS.drain);

  const centerX = sumpX + SUMP_WIDTH / 2;
  canvas.text(centerX, baseY + 38, '2 hố bơm thoát sàn hầm', { bold: true, anchor: 'middle' });
  canvas.text(centerX, baseY + 55, 'Mỗi hố: 2 bơm luân phiên', { size: FONT.small, anchor: 'middle' });
  canvas.text(centerX, baseY + 72, 'Bơm lên trần hầm 1 ra hạ tầng', { size: FONT.small, anchor: 'middle' });
}

function drawBox(canvas: Canvas, x: number, y: number, width: number, fill: string, title: string, detail: string) {
  canvas.rect(x, y, width, BOX_HEIGHT, fill, COLORS.wall);
  canvas.text(x + width / 2, y + 22, title, { bold: true, anchor: 'middle' });
  canvas.text(x + width / 2, y + 41, detail, { anchor: 'middle' });
}

export function drawDrainage(canvas: Canvas, data: SchematicData, building: Building, geometry: DrainageGeometry) {
  const { levels, roofY, baseY } = building;
  const { startX, hasBasement, outlets, stacks, rainX, septicBoxX, greaseBoxX, manhole, sumpX, rainBoxX } = geometry;
  const above = levels.filter((level) => level.floor > 0);
  const b1 = hasBasement ? levels.find((level) => level.floor === -1)! : null;
  const vented = hasVentStack(data);
  const inspections = inspectionFloors(data.floors!);
  const stackXs = stacks.map((_, index) => startX + index * STACK_WIDTH + 26);

  const tankTop = b1 ? b1.bottom - BOX_HEIGHT : baseY + TANK_ROW;
  const manholeTop = b1 ? tankTop : baseY + MANHOLE_ROW;
  const outletX = (outlet: DrainDestination) => {
    if (!b1) return startX + outlets.indexOf(outlet) * OUTLET_STEP + OUTLET_WIDTH / 2;
    if (outlet === 'septic') return septicBoxX! + OUTLET_WIDTH / 2;
    if (outlet === 'grease') return greaseBoxX! + OUTLET_WIDTH / 2;
    return manhole!.x + 24;
  };

  stacks.forEach((stack, index) => {
    const x = stackXs[index];
    // Có ống thông hơi chung thì trục dừng ở chỗ nối trên cùng, không thì kéo vượt mái.
    const top = vented ? roofY + 4 : roofY - ABOVE_ROOF;
    const runY = b1 ? b1.top + B1_RUN_OFFSET[stack.destination] : baseY + RUN_OFFSET[stack.destination];
    // Nước xám đi thẳng vào hố ga, xí và bếp qua bể xử lý trước.
    const end = stack.destination === 'sewer' ? manholeTop : tankTop;
    canvas.pipe([[x, top], [x, runY], [outletX(stack.destination), runY], [outletX(stack.destination), end]], COLORS.drain);
    for (const level of above) {
      canvas.pipe([[x - 18, level.mid - 2], [x, level.mid + 5]], COLORS.drain, 2);
      if (inspections.has(level.floor)) drawInspection(canvas, x, level.mid + 1);
    }
    if (!vented) {
      cap(canvas, x, top, COLORS.drain);
      canvas.text(x + 7, roofY - 18, 'Thông hơi vượt', { size: FONT.small });
      canvas.text(x + 7, roofY - 5, 'mái 0,7 m', { size: FONT.small });
    }
    const lines = wrapText(shortStackName(stack.name), STACK_WIDTH - 12, FONT.base, 2, true);
    lines.forEach((line, i) => canvas.text(x - 20, roofY - 52 - (lines.length - 1 - i) * 15, line, { bold: true }));
    canvas.text(x - 20, roofY - 36, diameterText(stack.diameter));
  });

  if (vented) drawVentStack(canvas, data, above, roofY, geometry, stackXs);

  canvas.path(`M ${rainX - 9} ${roofY - 9} L ${rainX + 9} ${roofY - 9} L ${rainX} ${roofY} Z`, COLORS.white, COLORS.rain);
  const rainRun = b1 ? b1.top + 68 : baseY + RUN_OFFSET.rain;
  // Ống mưa chỉ bẻ ngang khi hố ga không nằm dưới nó.
  const rainEnd = rainX >= rainBoxX + 16 ? rainX : rainBoxX + RAIN_BOX_WIDTH / 2;
  const rainBend: [number, number][] = rainEnd > rainX ? [[rainX, rainRun], [rainEnd, rainRun]] : [];
  canvas.pipe([[rainX, roofY], ...rainBend, [rainEnd, manholeTop]], COLORS.rain);
  canvas.text(rainX - 26, roofY - 74, 'Thoát mưa mái', { bold: true });
  if (data.storm.length === 0) canvas.text(rainX - 26, roofY - 57, MISSING);
  data.storm.slice(0, 3).forEach((item, i) => canvas.text(rainX - 26, roofY - 57 + i * 16, `${show(item.count, 0)} ống D${item.dn}`));

  if (!b1) {
    for (const outlet of outlets) {
      if (outlet === 'sewer') continue;
      const x = outletX(outlet);
      const [title, volume] = outlet === 'septic' ? ['Bể tự hoại', data.septicVolume] : ['Bể tách mỡ', data.greaseVolume];
      drawBox(canvas, x - OUTLET_WIDTH / 2, tankTop, OUTLET_WIDTH, COLORS.waste, title as string, volume === null ? MISSING : `${show(volume as number)} m³`);
      canvas.pipe([[x, tankTop + BOX_HEIGHT], [x, manholeTop]], COLORS.drain);
    }
    if (manhole) drawBox(canvas, manhole.x, manholeTop, manhole.width, COLORS.waste, 'Hố ga thoát nước thải', 'ngoài nhà');
    drawBox(canvas, rainBoxX, manholeTop, RAIN_BOX_WIDTH, COLORS.room, 'Hố ga thoát mưa', 'ngoài nhà');
    return;
  }

  // Có tầng hầm: bể tự hoại, bể tách mỡ và hố ga đặt tại sàn hầm đầu tiên (dưới sàn tầng 1).
  if (septicBoxX !== null) {
    drawBox(canvas, septicBoxX, tankTop, OUTLET_WIDTH, COLORS.waste, 'Bể tự hoại', data.septicVolume === null ? MISSING : `${show(data.septicVolume)} m³`);
    if (greaseBoxX !== null) {
      const septicCenter = septicBoxX + OUTLET_WIDTH / 2;
      canvas.pipe(
        [
          [septicCenter, b1.bottom],
          [septicCenter, b1.bottom + 10],
          [manhole!.x + 24, b1.bottom + 10],
          [manhole!.x + 24, b1.bottom],
        ],
        COLORS.drain,
      );
    } else {
      canvas.pipe([[septicBoxX + OUTLET_WIDTH, b1.bottom - 26], [manhole!.x, b1.bottom - 26]], COLORS.drain);
    }
  }
  if (greaseBoxX !== null) {
    drawBox(canvas, greaseBoxX, tankTop, OUTLET_WIDTH, COLORS.waste, 'Bể tách mỡ', data.greaseVolume === null ? MISSING : `${show(data.greaseVolume)} m³`);
    canvas.pipe([[greaseBoxX + OUTLET_WIDTH, b1.bottom - 26], [manhole!.x, b1.bottom - 26]], COLORS.drain);
  }
  if (manhole) drawBox(canvas, manhole.x, manholeTop, manhole.width, COLORS.waste, 'Hố ga thoát nước thải', 'ngoài nhà');
  drawBox(canvas, rainBoxX, manholeTop, RAIN_BOX_WIDTH, COLORS.room, 'Hố ga thoát mưa', 'ngoài nhà');

  drawSumps(canvas, building, b1, manhole!, sumpX!);
}
