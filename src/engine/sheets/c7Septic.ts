// C.7 Bể tự hoại. Giữ đúng số hàng/cột của workbook.
import type { ProjectInput } from '../../types/waterSystem';
import { roundUp } from '../excelMath';
import { Context, SheetBuilder } from '../rows';
import type { WaterRows } from './c1Water';

export function calculateSeptic(input: ProjectInput, context: Context, water: WaterRows) {
  const sheet = new SheetBuilder('c7', context);
  const { septic } = input;
  const at = sheet.single.bind(sheet);

  const D5 = at(sheet.link({ cell: 'D5', label: 'Tổng dung tích nước thải sinh hoạt', symbol: 'QSTP', unit: 'm³' }, water.K23));
  const G6 = at(
    sheet.input({ cell: 'G6', auxiliary: true, label: 'Tỷ lệ nước thải vào bể tự hoại', value: septic.inflowRatio, path: 'septic.inflowRatio', role: 'default' }),
  );
  const D6 = at(
    sheet.calc({
      cell: 'D6',
      label: 'Lưu lượng nước vào bể tự hoại',
      symbol: 'QTH',
      unit: 'm³',
      deps: { q: D5, k: G6 },
      compute: (v) => v.q * v.k,
      formula: '{q} × {k}',
      excel: (r) => `${r.q}*${septic.inflowRatio}`,
    }),
  );
  const D7 = at(
    sheet.calc({
      cell: 'D7',
      label: 'Thể tích bể tự hoại',
      symbol: 'V',
      unit: 'm³',
      deps: { q: D6 },
      compute: (v) => roundUp(v.q * 0.75 + 4.25, 0),
      formula: 'Làm tròn lên của {q} × 0,75 + 4,25',
      excel: (r) => `ROUNDUP(${r.q}*0.75+4.25,0)`,
    }),
  );
  const D9 = at(
    sheet.input({ cell: 'D9', label: 'Chiều cao mực nước', symbol: 'H1', unit: 'm', value: septic.waterHeight, path: 'septic.waterHeight' }),
  );
  const D8 = at(
    sheet.calc({
      cell: 'D8',
      label: 'Diện tích bề mặt bể chọn',
      symbol: 'S1',
      unit: 'm²',
      deps: { v: D7, h: D9 },
      compute: (v) => roundUp(v.v / v.h, 0),
      formula: 'Làm tròn lên của {v} / {h}',
      excel: (r) => `ROUNDUP(${r.v}/${r.h},0)`,
      override: { value: septic.surfaceOverride, path: 'septic.surfaceOverride' },
    }),
  );

  return { sheet: sheet.result(), D7, D8, D9 };
}
