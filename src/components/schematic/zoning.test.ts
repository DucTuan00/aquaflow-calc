import { describe, expect, it } from 'vitest';
import type { SchematicRiser } from '../../types/waterSystem';
import { autoZoneNote, autoZones, floorOf, levelOf, planSupply, type Zone } from './zoning';

/** Zone viết gọn theo level: "2B18-20" = đoạn 2, tăng áp, level 18 đến 20. */
const brief = (zones: Zone[]) => zones.map((zone) => `${zone.section}${zone.type === 'boosted' ? 'B' : 'G'}${zone.low}-${zone.high}`).join(' ');

/** Đoạn dưới của mọi nhà chia hai đoạn: level 20 là tầng kỹ thuật. */
const LOWER = '1B17-19 1G13-16 1G9-12 1G5-8 1G1-4';

describe('chia zone theo số tầng', () => {
  it.each([
    [1, 0, '1G1-1'],
    [4, 0, '1G1-4'],
    [4, 1, '1G1-5'],
    [5, 0, '1B3-5 1G1-2'],
    [5, 1, '1B4-6 1G1-3'],
    [7, 0, '1B5-7 1G2-4 1G1-1'],
    [10, 0, '1B8-10 1G4-7 1G1-3'],
    [10, 3, '1B11-13 1G7-10 1G1-6'],
    [11, 0, '1B9-11 1G5-8 1G1-4'],
    [21, 3, '1B22-24 1G17-21 1G13-16 1G9-12 1G5-8 1G1-4'],
    [39, 0, '1B37-39 1G32-36 1G27-31 1G22-26 1G17-21 1G13-16 1G9-12 1G5-8 1G1-4'],
    [40, 0, `2B38-40 2G33-37 2G29-32 2G25-28 2G21-24 ${LOWER}`],
    [41, 3, `2B42-44 2G37-41 2G33-36 2G29-32 2G25-28 2G21-24 ${LOWER}`],
    [50, 2, `2B50-52 2G45-49 2G40-44 2G35-39 2G30-34 2G25-29 2G21-24 ${LOWER}`],
  ])('%i tầng nổi, %i tầng hầm', (floors, basements, expected) => {
    const zones = autoZones(floors, basements);
    expect(brief(zones)).toBe(expected);
    expect(zones.map((zone) => zone.number)).toEqual(zones.map((_, i) => i + 1));
  });

  it('1–60 tầng nổi, 0–4 tầng hầm: mỗi level đúng một zone, zone liền nhau, tăng áp đúng 3 tầng', () => {
    for (let floors = 1; floors <= 60; floors += 1) {
      for (let basements = 0; basements <= 4; basements += 1) {
        const zones = autoZones(floors, basements);
        const label = `${floors}/${basements}`;
        const covered = zones.flatMap((zone) => Array.from({ length: zone.high - zone.low + 1 }, (_, i) => zone.low + i)).sort((a, b) => a - b);
        const expected = Array.from({ length: floors + basements }, (_, i) => i + 1).filter((level) => floors < 40 || level !== 20);
        expect(covered, label).toEqual(expected);
        for (const zone of zones) expect(zone.high, label).toBeGreaterThanOrEqual(zone.low);
        for (const zone of zones.filter((item) => item.type === 'boosted')) expect(zone.high - zone.low + 1, label).toBe(3);
        expect(zones.filter((zone) => zone.type === 'boosted'), label).toHaveLength(floors < 5 ? 0 : floors < 40 ? 1 : 2);
      }
    }
  });

  it('level đếm từ tầng hầm thấp nhất và đổi ngược lại đúng', () => {
    expect([-3, -1, 1, 17].map((floor) => levelOf(floor, 3))).toEqual([1, 3, 4, 20]);
    expect([1, 3, 4, 20].map((level) => floorOf(level, 3))).toEqual([-3, -1, 1, 17]);
  });
});

const riser = (name: string, type: SchematicRiser['type'], from: number | null, to: number | null, diameter = 63): SchematicRiser => ({
  id: name,
  name,
  type,
  from,
  to,
  diameter,
});

/** Các trục của dự án mẫu: 21 tầng nổi, 3 tầng hầm. */
const SAMPLE = [
  riser('C1', 'boosted', 19, 21),
  riser('C2', 'gravity', 14, 18),
  riser('C3', 'gravity', 9, 13),
  riser('C4', 'gravity', 4, 8),
  riser('C5', 'gravity', -3, 3, 40),
];
const without = (name: string) => SAMPLE.filter((item) => item.name !== name);
const changed = (name: string, fields: Partial<SchematicRiser>) => SAMPLE.map((item) => (item.name === name ? { ...item, ...fields } : item));
const names = (floors: number, basements: number, risers: SchematicRiser[]) =>
  planSupply(floors, basements, risers).risers.map((item) => `${item.number}:${item.name ?? '-'}`);

describe('kết hợp với trục khai ở C.4', () => {
  it('trục hợp với công trình thì vẽ theo C.4', () => {
    const plan = planSupply(21, 3, SAMPLE);
    expect(plan).toMatchObject({ auto: false, missing: false, techLevel: null });
    expect(brief(plan.risers)).toBe('1B22-24 1G17-21 1G12-16 1G7-11 1G1-6');
    expect(names(21, 3, [...SAMPLE].reverse())).toEqual(['1:C1', '2:C2', '3:C3', '4:C4', '5:C5']);
    expect(plan.risers.map((item) => item.diameter)).toEqual([63, 63, 63, 63, 40]);
  });

  it('trục song song cùng phạm vi chung một số zone', () => {
    const risers = [...SAMPLE, riser('C1b', 'boosted', 21, 19), riser('C3b', 'gravity', 9, 13)];
    expect(planSupply(21, 3, risers).auto).toBe(false);
    expect(names(21, 3, risers)).toEqual(['1:C1', '1:C1b', '2:C2', '3:C3', '3:C3b', '4:C4', '5:C5']);
  });

  it('trục chưa khai tầng không làm hỏng các trục còn lại', () => {
    expect(planSupply(21, 3, [...SAMPLE, riser('C9', 'gravity', null, 3)]).auto).toBe(false);
  });

  it.each([
    ['hở tầng', without('C3')],
    ['chồng tầng', changed('C3', { to: 14 })],
    ['thiếu tăng áp ở zone cao nhất', changed('C1', { type: 'gravity' })],
    ['tăng áp ở zone dưới', changed('C3', { type: 'boosted' })],
    ['vượt số tầng nổi', changed('C1', { to: 22 })],
    ['vượt số tầng hầm', changed('C5', { from: -4 })],
    ['khai tầng 0', changed('C5', { from: 0 })],
    ['chưa khai trục nào', []],
  ])('%s thì tự chia theo luật', (_, risers) => {
    expect(planSupply(21, 3, risers).auto).toBe(true);
  });

  it('nhà dưới 5 tầng chỉ một phạm vi, không tăng áp', () => {
    expect(planSupply(4, 1, [riser('A', 'gravity', -1, 4)]).auto).toBe(false);
    expect(planSupply(4, 1, [riser('A', 'gravity', -1, 4), riser('B', 'gravity', 4, -1)]).auto).toBe(false);
    expect(planSupply(4, 1, [riser('A', 'boosted', -1, 4)]).auto).toBe(true);
    expect(planSupply(4, 0, [riser('A', 'gravity', 3, 4), riser('B', 'gravity', 1, 2)]).auto).toBe(true);
  });

  // 41 tầng nổi, 3 tầng hầm: tầng kỹ thuật (level 20) là tầng 17.
  const TALL = [
    riser('T1', 'boosted', 39, 41),
    riser('T2', 'gravity', 18, 38),
    riser('D1', 'boosted', 14, 16),
    riser('D2', 'gravity', -3, 13),
  ];

  it('nhà chia hai đoạn: mỗi đoạn có zone tăng áp riêng, được bỏ trống hoặc khai cả tầng kỹ thuật', () => {
    const plan = planSupply(41, 3, TALL);
    expect(plan).toMatchObject({ auto: false, techLevel: 20 });
    expect(brief(plan.risers)).toBe('2B42-44 2G21-41 1B17-19 1G1-16');
    expect(planSupply(41, 3, [TALL[0], TALL[1], riser('D1', 'boosted', 14, 17), TALL[3]]).auto).toBe(false);
  });

  it('trục vắt qua hai đoạn hoặc bắt đầu từ tầng kỹ thuật thì tự chia', () => {
    expect(planSupply(41, 3, [TALL[0], riser('X', 'gravity', 14, 38), TALL[3]]).auto).toBe(true);
    expect(planSupply(41, 3, [TALL[0], riser('T2', 'gravity', 17, 38), TALL[2], TALL[3]]).auto).toBe(true);
    expect(planSupply(41, 3, [TALL[0], TALL[1], riser('D0', 'boosted', 17, 17), TALL[2], TALL[3]]).auto).toBe(true);
  });

  it('tự chia: chỉ zone trùng đúng loại và phạm vi mới lấy tên, đường kính của C.4', () => {
    const plan = planSupply(21, 3, [SAMPLE[0], SAMPLE[1], riser('C3', 'gravity', 9, 13), riser('C9', 'boosted', 10, 13)]);
    expect(plan).toMatchObject({ auto: true, missing: true });
    expect(plan.risers.map((item) => [item.name, item.diameter])).toEqual([
      ['C1', 63],
      ['C2', 63],
      [null, null],
      [null, null],
      [null, null],
      [null, null],
    ]);
  });

  it('tự chia mà trục nào cũng trùng C.4 thì không báo thiếu', () => {
    const risers = [riser('A', 'boosted', 3, 5), riser('B', 'gravity', 1, 2), riser('C', 'gravity', 1, 1)];
    expect(planSupply(5, 0, risers)).toMatchObject({ auto: true, missing: false });
  });

  it('ghi chú theo số tầng: nhà dưới 5 tầng chỉ báo khi thiếu đường kính', () => {
    expect(autoZoneNote(4, false)).toBeNull();
    expect(autoZoneNote(4, true)).toBe('Nhà dưới 5 tầng dùng một ống đứng; chưa có đường kính vì C.4 chưa khai đúng phạm vi này.');
    expect(autoZoneNote(5, false)).toBe('Zone chia tự động theo số tầng.');
    expect(autoZoneNote(5, true)).toBe('Zone chia tự động theo số tầng; trục chưa có đường kính vì C.4 chưa khai đúng phạm vi này.');
  });
});
