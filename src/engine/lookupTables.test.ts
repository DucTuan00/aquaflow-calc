import { describe, expect, it } from 'vitest';
import {
  BETA_MAX,
  DRAIN_TABLE,
  findMeter,
  METER_LIMITS,
  METER_OPTIONS,
  METER_RESISTANCE,
  PPR_PIPES,
  STORM_CAPACITY,
  stormCapacity,
  SUPPLY_EQUIVALENTS,
} from './lookupTables';
import { columnName } from './rows';
import { cellValue, readWorkbook, WORKBOOK_PATH } from './testWorkbook';

describe('bảng tra', () => {
  it('có đủ danh mục ống và đồng hồ', () => {
    expect(PPR_PIPES).toHaveLength(48);
    expect(new Set(PPR_PIPES.map((pipe) => pipe.name)).size).toBe(48);
    // Tra đúng "DN50": dòng sức cản "DN50 '" bị bỏ qua, lấy dòng lưu lượng DN50 đầu tiên.
    expect(findMeter('DN50')).toEqual({ s: 0.265, nominal: 10, max: 60, min: 5.28 });
    expect(METER_OPTIONS).toEqual(['DN15', 'DN20', 'DN25', 'DN32', 'DN40', 'DN50', 'DN80', 'DN100', 'DN150', 'DN200']);
  });

  it('năng lực thoát mưa theo đúng cột của workbook', () => {
    expect(stormCapacity('funnel', 50)).toBe(5);
    expect(stormCapacity('stack', 75)).toBe(10);
    expect(stormCapacity('stack', 110)).toBe(20);
    expect(stormCapacity('stack', 125)).toBe(35);
    expect(stormCapacity('horizontal', 200, 2)).toBe(42.7);
    expect(stormCapacity('funnel', 250)).toBeNull();
    expect(stormCapacity('horizontal', 50)).toBeNull();
  });

  it.skipIf(!WORKBOOK_PATH)(
    'trùng khớp với workbook',
    async () => {
      const workbook = await readWorkbook();
      const db = workbook.getWorksheet('C.0 Database')!;
      const row = (address: string) => cellValue(db, address);

      PPR_PIPES.forEach((pipe, i) => {
        const r = 7 + i;
        expect([row(`AA${r}`), row(`Y${r}`), row(`AB${r}`), row(`AD${r}`), row(`AF${r}`)]).toEqual([
          pipe.name,
          pipe.outside,
          pipe.pn,
          pipe.thickness,
          pipe.inside,
        ]);
      });
      METER_RESISTANCE.forEach((item, i) => {
        expect([row(`AG${7 + i}`), row(`AH${7 + i}`)]).toEqual([item.dn, item.s]);
      });
      METER_LIMITS.forEach((item, i) => {
        const r = 7 + i;
        expect([row(`AI${r}`), row(`AJ${r}`), row(`AK${r}`), row(`AL${r}`)]).toEqual([
          item.dn,
          item.nominal,
          item.max,
          item.min,
        ]);
      });
      BETA_MAX.forEach((item, i) => {
        const column = columnName(67 + i);
        expect([row(`${column}5`), row(`${column}6`)]).toEqual([item.thousandPeople, item.betaMax]);
      });
      DRAIN_TABLE.forEach((item, i) => {
        const column = columnName(84 + i);
        const capacity = (r: number) => row(`${column}${r}`) ?? null;
        expect([row(`${column}5`), capacity(7), capacity(8), capacity(9)]).toEqual([
          item.size,
          item.stack,
          item.horizontal,
          item.vent,
        ]);
      });

      const storm = workbook.getWorksheet('C.6 Storm water')!;
      STORM_CAPACITY.forEach((item) => {
        const read = (r: number) => cellValue(storm, `${item.column}${r}`) ?? null;
        expect([read(8), read(9), read(10), read(11), read(12)]).toEqual([
          item.dn,
          item.funnel,
          item.stack,
          item.horizontal1,
          item.horizontal2,
        ]);
      });
      const cold = workbook.getWorksheet('C.4 Hydraulic Cold')!;
      const columns = { lavabo: 'D', shower: 'E', bath: 'F', sink: 'G', urinal: 'H', toilet: 'I', tap: 'J', washer: 'K' } as const;
      for (const [fixture, column] of Object.entries(columns)) {
        expect(cellValue(cold, `${column}5`)).toBe(SUPPLY_EQUIVALENTS[fixture as keyof typeof columns]);
      }
    },
    60_000,
  );
});
