// Tính toàn bộ dự án. Công thức từng hạng mục nằm trong ./sheets; bảng tra trong ./lookupTables.
import type { ProjectInput, ProjectResult } from '../types/waterSystem';
import { Context } from './rows';
import { calculateWater } from './sheets/c1Water';
import { calculateTank } from './sheets/c2Tank';
import { calculatePump } from './sheets/c3Pump';
import { calculateCold } from './sheets/c4Cold';
import { calculateDrainage } from './sheets/c5Drainage';
import { calculateStorm } from './sheets/c6Storm';
import { calculateSeptic } from './sheets/c7Septic';
import { calculateGrease } from './sheets/c8Grease';
import { validateProject } from './validation';

export function calculateProject(input: ProjectInput) {
  const issues = validateProject(input);
  const context = new Context(issues);

  // Thứ tự theo phụ thuộc: C.3 dùng lưu lượng tuyến của C.4; C.2 lấy bể mái từ C.3.
  const water = calculateWater(input, context);
  const cold = calculateCold(input, context, water);
  const pump = calculatePump(input, context, water, cold);
  const tank = calculateTank(input, context, water, pump);
  const drainage = calculateDrainage(input, context, cold);
  const storm = calculateStorm(input, context);
  const septic = calculateSeptic(input, context, water);
  const grease = calculateGrease(input, context, water);

  const result: ProjectResult = {
    issues,
    sheets: {
      c1: water.sheet,
      c2: tank.sheet,
      c3: pump.sheet,
      c4: cold.sheet,
      c5: drainage.sheet,
      c6: storm.sheet,
      c7: septic.sheet,
      c8: grease.sheet,
    },
  };
  return { ...result, parts: { water, tank, cold, pump, drainage, storm, septic, grease } };
}

export type Calculation = ReturnType<typeof calculateProject>;
