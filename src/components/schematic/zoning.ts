// Chia zone cấp nước theo số tầng và đối chiếu với các trục khai ở C.4. Thuần dữ liệu, không React.
// "Level" là số thứ tự đếm từ tầng thấp nhất (gồm cả hầm) lên, bắt đầu từ 1.
import type { SchematicRiser } from '../../types/waterSystem';

export type ZoneType = SchematicRiser['type'];
export type Section = 1 | 2;

export interface Zone {
  /** Đánh từ trên xuống, liên tục qua hai đoạn. */
  number: number;
  section: Section;
  type: ZoneType;
  low: number;
  high: number;
}

/** Trục được vẽ: một zone cùng tên và đường kính lấy từ C.4 (null = chưa có). */
export interface SupplyRiser extends Zone {
  name: string | null;
  diameter: number | null;
}

export interface SupplyPlan {
  /** Zone tự chia theo số tầng vì các trục ở C.4 chưa hợp với công trình. */
  auto: boolean;
  /** Có zone không trùng trục nào của C.4. */
  missing: boolean;
  /** Level đặt bể trung gian, null nếu nhà không chia hai đoạn. */
  techLevel: number | null;
  risers: SupplyRiser[];
}

/** Từ số tầng nổi này thì chia công trình làm hai đoạn. */
const TALL_FROM = 40;
/** Level đặt bể trung gian, không có nhánh tới thiết bị. */
const SPLIT_LEVEL = 20;
/** Dưới số tầng nổi này thì một ống đứng cho cả nhà. */
export const ZONED_FROM = 5;
const BOOSTED_LEVELS = 3;

export const levelOf = (floor: number, basements: number) => (floor > 0 ? basements + floor : basements + floor + 1);
export const floorOf = (level: number, basements: number) => (level > basements ? level - basements : level - basements - 1);
export const techLevelOf = (floors: number) => (floors >= TALL_FROM ? SPLIT_LEVEL : null);

/** Số level của từng zone tự chảy, từ trên xuống, cho `rest` level dưới zone tăng áp. */
function gravitySizes(rest: number, floors: number): number[] {
  if (floors <= 10) {
    if (rest <= 3) return [rest];
    const second = rest <= 6 ? 3 : 4;
    return [second, rest - second];
  }
  // Chia đều, mỗi zone tối đa 5 level; phần dư dồn cho các zone trên.
  const count = Math.ceil(rest / 5);
  return Array.from({ length: count }, (_, i) => Math.floor(rest / count) + (i < rest % count ? 1 : 0));
}

/** Zone theo luật chia tầng, từ trên xuống. */
export function autoZones(floors: number, basements: number): Zone[] {
  const top = floors + basements;
  if (floors < ZONED_FROM) return [{ number: 1, section: 1, type: 'gravity', low: 1, high: top }];

  const tech = techLevelOf(floors);
  const sections: { section: Section; bottom: number; top: number }[] =
    tech === null
      ? [{ section: 1, bottom: 1, top }]
      : [
          { section: 2, bottom: tech + 1, top },
          { section: 1, bottom: 1, top: tech - 1 },
        ];

  const zones: Omit<Zone, 'number'>[] = [];
  for (const { section, bottom, top: high } of sections) {
    let next = high - BOOSTED_LEVELS;
    zones.push({ section, type: 'boosted', low: next + 1, high });
    for (const size of gravitySizes(next - bottom + 1, floors)) {
      zones.push({ section, type: 'gravity', low: next - size + 1, high: next });
      next -= size;
    }
  }
  return zones.map((zone, index) => ({ number: index + 1, ...zone }));
}

interface Declared {
  riser: SchematicRiser;
  low: number;
  high: number;
}

/** Phạm vi level của trục C.4; null nếu chưa khai tầng hoặc khai tầng không có trong công trình. */
function declare(riser: SchematicRiser, floors: number, basements: number): Declared | null {
  const { from, to } = riser;
  if (from === null || to === null) return null;
  const exists = (floor: number) => floor !== 0 && floor >= -basements && floor <= floors;
  if (!exists(from) || !exists(to)) return null;
  return { riser, low: levelOf(Math.min(from, to), basements), high: levelOf(Math.max(from, to), basements) };
}

const sameRange = (a: { low: number; high: number }, b: { low: number; high: number }) => a.low === b.low && a.high === b.high;

/** Zone lấy theo C.4 khi các trục khai tầng hợp với công trình; ngược lại null. */
function zonesFromRoutes(floors: number, basements: number, risers: SchematicRiser[]): SupplyRiser[] | null {
  const declared = risers.filter((riser) => riser.from !== null && riser.to !== null).map((riser) => declare(riser, floors, basements));
  if (declared.length === 0 || declared.some((item) => item === null)) return null;
  const list = declared as Declared[];

  const tech = techLevelOf(floors);
  const sectionOf = (item: Declared): Section => (tech !== null && item.low > tech ? 2 : 1);
  // Không trục nào vắt qua hai đoạn hoặc bắt đầu từ tầng kỹ thuật.
  if (tech !== null && list.some((item) => item.low === tech || (item.low < tech && item.high > tech))) return null;

  // Trục song song cùng phạm vi tính là một zone; các zone phủ mỗi level đúng một lần.
  const ranges = list
    .filter((item, i) => list.findIndex((other) => sameRange(item, other)) === i)
    .sort((a, b) => b.high - a.high);
  for (let level = 1; level <= floors + basements; level += 1) {
    const count = ranges.filter((range) => range.low <= level && level <= range.high).length;
    if (count > 1 || (count === 0 && level !== tech)) return null;
  }
  if (floors < ZONED_FROM && ranges.length !== 1) return null;

  const result: SupplyRiser[] = [];
  for (const [index, range] of ranges.entries()) {
    const section = sectionOf(range);
    // Zone cao nhất của mỗi đoạn dùng bơm tăng áp, còn lại tự chảy.
    const highest = ranges.findIndex((other) => sectionOf(other) === section) === index;
    const type: ZoneType = floors >= ZONED_FROM && highest ? 'boosted' : 'gravity';
    for (const { riser } of list.filter((item) => sameRange(item, range))) {
      if (riser.type !== type) return null;
      result.push({ number: index + 1, section, type, low: range.low, high: range.high, name: riser.name, diameter: riser.diameter });
    }
  }
  return result;
}

export function planSupply(floors: number, basements: number, risers: SchematicRiser[]): SupplyPlan {
  const techLevel = techLevelOf(floors);
  const declared = zonesFromRoutes(floors, basements, risers);
  if (declared) return { auto: false, missing: false, techLevel, risers: declared };

  let missing = false;
  const routes = risers.map((riser) => declare(riser, floors, basements)).filter((item) => item !== null);
  const planned = autoZones(floors, basements).flatMap((zone): SupplyRiser[] => {
    // Chỉ lấy tên và đường kính khi trùng đúng loại và phạm vi; không tự suy ra.
    const matches = routes.filter((item) => item.riser.type === zone.type && sameRange(item, zone));
    if (matches.length === 0) {
      missing = true;
      return [{ ...zone, name: null, diameter: null }];
    }
    return matches.map(({ riser }) => ({ ...zone, name: riser.name, diameter: riser.diameter }));
  });
  return { auto: true, missing, techLevel, risers: planned };
}

/** Ghi chú khi sơ đồ không vẽ theo C.4; null nếu không có gì cần nói. */
export function autoZoneNote(floors: number, missing: boolean): string | null {
  const reason = 'chưa có đường kính vì C.4 chưa khai đúng phạm vi này.';
  // Nhà thấp không chia zone nên chỉ báo khi thiếu đường kính.
  if (floors < ZONED_FROM) return missing ? `Nhà dưới 5 tầng dùng một ống đứng; ${reason}` : null;
  return missing ? `Zone chia tự động theo số tầng; trục ${reason}` : 'Zone chia tự động theo số tầng.';
}
