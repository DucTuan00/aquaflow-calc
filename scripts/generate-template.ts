/** Tạo file mẫu sạch public/templates/water-calc-template.xlsx: npm run template */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_INPUT } from '../src/constants/defaults';
import { calculateWaterSystem } from '../src/engine/calculations';
import { buildWorkbook, TEMPLATE_PATH } from '../src/services/excelExport';

const target = fileURLToPath(new URL(`../public/${TEMPLATE_PATH}`, import.meta.url));
mkdirSync(fileURLToPath(new URL('../public/templates/', import.meta.url)), { recursive: true });

const workbook = await buildWorkbook(DEFAULT_INPUT, calculateWaterSystem(DEFAULT_INPUT), undefined, {
  date: null,
});
await workbook.xlsx.writeFile(target);
console.log(`Đã tạo file mẫu: ${target}`);
