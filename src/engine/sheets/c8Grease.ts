// C.8 Bể tách mỡ. Giữ đúng số hàng/cột của workbook.
import type { ProjectInput } from '../../types/waterSystem';
import { roundUp } from '../excelMath';
import { Context, SheetBuilder } from '../rows';
import type { WaterRows } from './c1Water';

export function calculateGrease(input: ProjectInput, context: Context, water: WaterRows) {
  const sheet = new SheetBuilder('c8', context);
  const { grease } = input;
  const at = sheet.single.bind(sheet);

  const G6 = at(
    sheet.input({ cell: 'G6', auxiliary: true, label: 'Tỷ lệ suất ăn trên số người', value: grease.mealRatio, path: 'grease.mealRatio', role: 'default' }),
  );
  const D6 = at(
    sheet.calc({
      cell: 'D6',
      label: 'Số khẩu phần ăn',
      symbol: 'N',
      unit: 'suất',
      deps: { p: water.residentialPeople, k: G6 },
      compute: (v) => v.p * v.k,
      formula: '{p} × {k}',
      excel: (r) => `${r.p}*${grease.mealRatio}`,
      override: { value: grease.mealsOverride, path: 'grease.mealsOverride' },
    }),
  );
  const D7 = at(
    sheet.input({ cell: 'D7', label: 'Tiêu chuẩn thải nước', symbol: 'a', unit: 'l/suất ăn', value: grease.wastePerMeal, path: 'grease.wastePerMeal', role: 'default' }),
  );
  const D8 = at(
    sheet.input({ cell: 'D8', label: 'Thời gian lưu nước trong bể', symbol: 't', unit: 'h', value: grease.hours, path: 'grease.hours', role: 'default' }),
  );
  const D9 = at(
    sheet.input({ cell: 'D9', label: 'Hệ số sử dụng', symbol: 'K', value: grease.factor, path: 'grease.factor', role: 'default' }),
  );
  const D5 = at(
    sheet.calc({
      cell: 'D5',
      label: 'Dung tích bể tách mỡ',
      symbol: 'Wtb',
      unit: 'm³',
      deps: { n: D6, a: D7, t: D8, k: D9 },
      compute: (v) => roundUp((v.n * v.a * v.t * v.k) / 1000, 0),
      formula: 'Làm tròn lên của {n} × {a} × {t} × {k} / 1000',
      excel: (r) => `ROUNDUP(${r.n}*${r.a}*${r.t}*${r.k}/1000,0)`,
    }),
  );
  const D11 = at(
    sheet.input({ cell: 'D11', label: 'Chiều cao mực nước', symbol: 'H', unit: 'm', value: grease.waterHeight, path: 'grease.waterHeight' }),
  );
  const D10 = at(
    sheet.calc({
      cell: 'D10',
      label: 'Diện tích bề mặt bể chọn',
      symbol: 'S',
      unit: 'm²',
      deps: { v: D5, h: D11 },
      compute: (v) => roundUp(v.v / v.h, 0),
      formula: 'Làm tròn lên của {v} / {h}',
      excel: (r) => `ROUNDUP(${r.v}/${r.h},0)`,
      override: { value: grease.surfaceOverride, path: 'grease.surfaceOverride' },
    }),
  );

  return { sheet: sheet.result(), D5, D10, D11 };
}
