// Cấp nước: đồng hồ, bể ngầm, bơm chuyển, bể mái, bơm tăng áp và bình tích áp.
import type { SchematicData } from '../../../types/waterSystem';
import { COLORS, type Canvas } from '../canvas';
import { MISSING, show, type Building } from './shared';

export const SUPPLY = {
  /** Trục ống đẩy của bơm chuyển. */
  riserX: 150,
  gravityY: 120,
  boostedY: 150,
  gravityStartX: 340,
  boosterX: 230,
};

/** Phần trên mái: bể mái, bơm tăng áp, bình tích áp. */
export function drawRoofPlant(canvas: Canvas, data: SchematicData) {
  const { roofTank, booster } = data;
  canvas.rect(180, 30, 200, 70, COLORS.water, COLORS.wall);
  canvas.text(280, 56, 'Bể nước mái', { size: 12, bold: true, anchor: 'middle' });
  const volume = roofTank.count === null || roofTank.volume === null ? MISSING : `${show(roofTank.count, 0)} két × ${show(roofTank.volume)} m³`;
  canvas.text(280, 76, volume, { anchor: 'middle' });

  const x = SUPPLY.boosterX;
  const y = SUPPLY.boostedY;
  canvas.pipe([[x, 100], [x, y - 10]], COLORS.supply);
  canvas.pump(x, y, COLORS.supply);
  // Bình tích áp nối vào ống đẩy bằng một nhánh ngắn.
  canvas.pipe([[300, y], [300, y + 8]], COLORS.supply, 2);
  canvas.circle(300, y + 17, 9, COLORS.supply, COLORS.water);

  canvas.text(165, 188, `Bơm tăng áp: ${show(booster.count, 0)} bơm`, { bold: true });
  canvas.text(165, 202, `Q = ${show(booster.flow)} m³/h · H = ${show(booster.head)} m`);
  canvas.text(165, 216, `Bình tích áp: ${booster.vessel === null ? MISSING : `${show(booster.vessel, 0)} lít`}`);
}

/** Phần ngầm: nước đô thị qua đồng hồ vào bể thô, bơm chuyển hút từ bể tinh đẩy lên bể mái. */
export function drawUndergroundPlant(canvas: Canvas, data: SchematicData, building: Building) {
  const base = building.baseY;
  const { transfer } = data;

  const tankTop = base + 70;
  canvas.rect(130, tankTop, 250, 64, COLORS.water, COLORS.wall);
  canvas.line([[255, tankTop], [255, tankTop + 64]], COLORS.wall, 1.5);
  canvas.text(192, tankTop + 28, 'Bể ngầm (thô)', { bold: true, anchor: 'middle' });
  canvas.text(192, tankTop + 46, data.rawTank === null ? MISSING : `${show(data.rawTank)} m³`, { anchor: 'middle' });
  canvas.text(318, tankTop + 28, 'Bể ngầm (tinh)', { bold: true, anchor: 'middle' });
  canvas.text(318, tankTop + 46, data.cleanTank === null ? MISSING : `${show(data.cleanTank)} m³`, { anchor: 'middle' });

  const inletY = tankTop + 30;
  canvas.pipe([[16, inletY], [130, inletY]], COLORS.supply);
  canvas.circle(72, inletY, 9, COLORS.ink);
  // Kim đồng hồ.
  canvas.line([[67, inletY + 5], [77, inletY - 5]], COLORS.ink, 1.8);
  canvas.text(16, inletY - 16, 'Nước đô thị');
  canvas.text(16, inletY + 24, `ĐH DN${data.meterDN === null ? ` ${MISSING}` : show(data.meterDN, 0)}`);
  canvas.text(16, inletY + 38, `Ống D${data.inletDiameter === null ? ` ${MISSING}` : show(data.inletDiameter)}`);

  const pumpY = base + 36;
  const x = SUPPLY.riserX;
  canvas.pipe([[300, tankTop], [300, pumpY], [x + 10, pumpY]], COLORS.discharge);
  canvas.pump(x, pumpY, COLORS.discharge);
  canvas.pipe([[x, pumpY - 10], [x, 64], [180, 64]], COLORS.discharge, 3.5);
  canvas.text(x + 6, 124, `DN${transfer.nominal === null ? ` ${MISSING}` : show(transfer.nominal, 0)}`, { color: COLORS.discharge, size: 10 });

  canvas.text(400, base + 30, `Bơm chuyển: ${show(transfer.running, 0)} LV + ${show(transfer.standby, 0)} DP`, { bold: true });
  canvas.text(400, base + 46, `Q = ${show(transfer.flow)} m³/h · H = ${show(transfer.head)} m`);
}
