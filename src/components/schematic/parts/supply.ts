// Cấp nước: đồng hồ, bể ngầm, bơm chuyển, bể mái hoặc bể trung gian, bơm tăng áp và bình tích áp.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, FONT, type Canvas } from '../canvas';
import { MISSING, show, type Building, type Level } from './shared';

/**
 * Khu đặt bể: trên sàn mái, và trong tầng kỹ thuật của nhà chia hai đoạn. Cao độ tính từ mép
 * trên của khu, khu cao đúng bằng `height`.
 */
export const PLANT = {
  height: 240,
  tankTop: 28,
  /** Đáy bể: các ống từ bể bắt đầu từ đây. */
  tankBottom: 96,
  gravityY: 118,
  boostedY: 150,
  gravityStartX: 380,
  boosterX: 250,
};

/** Trục ống đẩy của bơm chuyển từ bể ngầm. */
const TRANSFER_X = 156;
/** Ống đẩy của bơm chuyển thứ hai, từ bể trung gian lên mái. */
const SECOND_X = 180;
/** Cao độ ống vào bể, tính từ mép trên khu đặt bể. */
const ROOF_INLET = 62;
const TECH_SUCTION = 44;
const TECH_INLET = 78;

const NOT_CALCULATED = 'chưa tính';

function drawTank(canvas: Canvas, top: number, title: string, detail: string) {
  canvas.rect(200, top + PLANT.tankTop, 210, PLANT.tankBottom - PLANT.tankTop, COLORS.water, COLORS.wall);
  canvas.text(305, top + 56, title, { size: FONT.box, bold: true, anchor: 'middle' });
  canvas.text(305, top + 78, detail, { anchor: 'middle' });
}

function drawBooster(canvas: Canvas, top: number, labelX: number, lines: string[]) {
  const x = PLANT.boosterX;
  const y = top + PLANT.boostedY;
  canvas.pipe([[x, top + PLANT.tankBottom], [x, y - 10]], COLORS.supply);
  canvas.pump(x, y, COLORS.supply);
  // Bình tích áp nối vào ống đẩy bằng một nhánh ngắn.
  canvas.pipe([[320, y], [320, y + 8]], COLORS.supply, 2);
  canvas.circle(320, y + 17, 9, COLORS.supply, COLORS.water);
  lines.forEach((line, i) => canvas.text(labelX, top + 192 + i * 17, line, { bold: i === 0 }));
}

/** Bể mái và, nếu có zone tăng áp, cụm bơm tăng áp trên mái. */
export function drawRoofPlant(canvas: Canvas, data: SchematicData, boosted: boolean, tall: boolean) {
  const { roofTank, booster } = data;
  const volume = roofTank.count === null || roofTank.volume === null ? MISSING : `${show(roofTank.count, 0)} két × ${show(roofTank.volume)} m³`;
  drawTank(canvas, 0, 'Bể nước mái', volume);
  if (!boosted) return;
  // Nhà chia hai đoạn có thêm ống đẩy thứ hai đi qua đây nên chữ lùi sang phải.
  drawBooster(canvas, 0, tall ? SECOND_X + 10 : 170, [
    `Bơm tăng áp: ${show(booster.count, 0)} bơm`,
    `Q = ${show(booster.flow)} m³/h · H = ${show(booster.head)} m`,
    `Bình tích áp: ${booster.vessel === null ? MISSING : `${show(booster.vessel, 0)} lít`}`,
  ]);
}

/** Bể trung gian và cụm tăng áp của đoạn dưới; C.3 chưa tính riêng các thiết bị này. */
export function drawTechPlant(canvas: Canvas, level: Level) {
  drawTank(canvas, level.top, 'Bể nước trung gian', NOT_CALCULATED);
  drawBooster(canvas, level.top, 170, [`Bơm tăng áp: ${NOT_CALCULATED}`, `Bình tích áp: ${NOT_CALCULATED}`]);
}

/** Phần ngầm: nước đô thị qua đồng hồ vào bể thô, bơm chuyển hút từ bể tinh đẩy lên bể phía trên. */
export function drawUndergroundPlant(canvas: Canvas, data: SchematicData, building: Building, tech: Level | null) {
  const base = building.baseY;
  const { transfer } = data;

  const tankTop = base + 68;
  canvas.rect(150, tankTop, 260, 64, COLORS.water, COLORS.wall);
  canvas.line([[280, tankTop], [280, tankTop + 64]], COLORS.wall, 1.5);
  canvas.text(215, tankTop + 28, 'Bể ngầm (thô)', { bold: true, anchor: 'middle' });
  canvas.text(215, tankTop + 48, data.rawTank === null ? MISSING : `${show(data.rawTank)} m³`, { anchor: 'middle' });
  canvas.text(345, tankTop + 28, 'Bể ngầm (tinh)', { bold: true, anchor: 'middle' });
  canvas.text(345, tankTop + 48, data.cleanTank === null ? MISSING : `${show(data.cleanTank)} m³`, { anchor: 'middle' });

  const inletY = tankTop + 26;
  canvas.pipe([[16, inletY], [150, inletY]], COLORS.supply);
  canvas.circle(100, inletY, 9, COLORS.ink);
  // Kim đồng hồ.
  canvas.line([[95, inletY + 5], [105, inletY - 5]], COLORS.ink, 1.8);
  canvas.text(16, inletY - 14, 'Nước đô thị', { size: FONT.small });
  canvas.text(16, inletY + 24, `ĐH DN${data.meterDN === null ? ` ${MISSING}` : show(data.meterDN, 0)}`, { size: FONT.small });
  canvas.text(16, inletY + 42, `Ống D${data.inletDiameter === null ? ` ${MISSING}` : show(data.inletDiameter)}`, { size: FONT.small });

  const pumpY = base + 36;
  const x = TRANSFER_X;
  const inlet = tech ? tech.top + TECH_INLET : ROOF_INLET;
  canvas.pipe([[320, tankTop], [320, pumpY], [x + 10, pumpY]], COLORS.discharge);
  canvas.pump(x, pumpY, COLORS.discharge);
  canvas.pipe([[x, pumpY - 10], [x, inlet], [200, inlet]], COLORS.discharge, 3.5);
  const dn = `DN${transfer.nominal === null ? ` ${MISSING}` : show(transfer.nominal, 0)}`;
  canvas.text(x + 6, tech ? tech.bottom + 16 : 124, dn, { color: COLORS.discharge, size: FONT.small });

  // Ghi ngay trên ống ngang của bơm chuyển, giữa sàn tầng hầm cuối và ống.
  canvas.text(x + 18, base + 15, `Bơm chuyển: ${show(transfer.running, 0)} LV + ${show(transfer.standby, 0)} DP`, { bold: true });
  canvas.text(x + 18, base + 30, `Q = ${show(transfer.flow)} m³/h · H = ${show(transfer.head)} m`);

  if (tech) {
    // Cụm bơm chuyển thứ hai: hút từ bể trung gian đẩy tiếp lên bể mái.
    const suction = tech.top + TECH_SUCTION;
    canvas.pipe([[200, suction], [SECOND_X, suction], [SECOND_X, ROOF_INLET], [200, ROOF_INLET]], COLORS.discharge, 3.5);
    canvas.pump(SECOND_X, tech.top + 13, COLORS.discharge);
    canvas.text(SECOND_X + 16, tech.top + 18, `Bơm chuyển lên mái: ${NOT_CALCULATED}`, { bold: true });
  }
}
