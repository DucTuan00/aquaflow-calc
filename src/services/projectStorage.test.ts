import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSampleProject } from '../constants/defaults';
import { calculateProject } from '../engine/calculations';
import savedV2 from './projectV2.fixture.json';
import { type KeyValueStore, projectKey, ProjectStorage, UNNAMED_PROJECT } from './projectStorage';

function fakeStore(limit = Number.POSITIVE_INFINITY) {
  const data = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      const used = [...data].reduce((n, [k, v]) => (k === key ? n : n + v.length), 0);
      if (used + value.length > limit) {
        throw Object.assign(new Error('exceeded'), { name: 'QuotaExceededError' });
      }
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
  return { store, data };
}

describe('lưu dự án trong trình duyệt', () => {
  it('lưu rồi đọc lại đúng nguyên dữ liệu đầu vào, kể cả ô trống và giá trị ngoài miền', () => {
    const storage = new ProjectStorage(fakeStore().store);
    const input = createSampleProject();
    input.water.areas[0].people = -5;
    input.tank.pumpStarts = null;
    expect(storage.save('a', input).ok).toBe(true);
    const loaded = storage.load('a');
    expect(loaded.ok && loaded.input).toEqual(input);
    expect(storage.list()).toEqual([{ id: 'a', name: 'Dự án mẫu', updatedAt: expect.any(String) }]);
  });

  it('chỉ lưu đầu vào, mọi khóa có tiền tố riêng', () => {
    const { store, data } = fakeStore();
    new ProjectStorage(store).save('a', createSampleProject());
    expect([...data.keys()].every((key) => key.startsWith('aquaflow:'))).toBe(true);
    expect(Object.keys(JSON.parse(data.get(projectKey('a'))!))).toEqual(['schemaVersion', 'updatedAt', 'input']);
  });

  it('hai dự án không lẫn nhau, xóa một dự án giữ nguyên dự án kia', () => {
    const storage = new ProjectStorage(fakeStore().store);
    storage.save('a', createSampleProject(), new Date('2026-01-01'));
    storage.save('b', createEmptyProject(), new Date('2026-02-01'));
    expect(storage.list().map((item) => item.name)).toEqual([UNNAMED_PROJECT, 'Dự án mẫu']);

    storage.setActiveId('b');
    storage.remove('b');
    expect(storage.activeId()).toBeNull();
    expect(storage.load('b').ok).toBe(false);
    const rest = storage.load('a');
    expect(rest.ok && rest.input).toEqual(createSampleProject());
  });

  it('dữ liệu hỏng hoặc khác phiên bản: báo lỗi và không xóa', () => {
    const { store, data } = fakeStore();
    const storage = new ProjectStorage(store);
    storage.save('a', createSampleProject());

    const broken = ['{khong phai json', JSON.stringify({ schemaVersion: 2, input: { info: 1 } })];
    const older = JSON.parse(data.get(projectKey('a'))!);
    older.schemaVersion = 1;
    older.input.schemaVersion = 1;
    broken.push(JSON.stringify(older));

    for (const raw of broken) {
      data.set(projectKey('a'), raw);
      const loaded = storage.load('a');
      expect(loaded.ok).toBe(false);
      expect(data.get(projectKey('a'))).toBe(raw);
      expect(storage.list().map((item) => item.id)).toEqual(['a']);
    }
  });

  it('danh mục hỏng được dựng lại từ các dự án, bản hỏng được giữ lại', () => {
    const { store, data } = fakeStore();
    const storage = new ProjectStorage(store);
    storage.save('a', createSampleProject());
    data.set('aquaflow:index', '{hong');
    expect(storage.list().map((item) => item.name)).toEqual(['Dự án mẫu']);
    expect(data.get('aquaflow:index-hong')).toBe('{hong');
  });

  it('bộ nhớ đầy hoặc bị chặn: trả lỗi, không ném ngoại lệ', () => {
    const full = new ProjectStorage(fakeStore(100).store);
    expect(full.save('a', createSampleProject())).toEqual({ ok: false, error: 'Bộ nhớ cục bộ của trình duyệt đã đầy' });

    const blocked = new ProjectStorage(null);
    expect(blocked.save('a', createSampleProject()).ok).toBe(false);
    expect(blocked.list()).toEqual([]);
    expect(blocked.load('a').ok).toBe(false);
    expect(() => blocked.remove('a')).not.toThrow();
  });
});

describe('mở dự án đã lưu ở bản 2', () => {
  type V2 = typeof savedV2;
  const UPDATED = '2026-12-01T00:00:00.000Z';

  /** Đặt một bản ghi bản 2 vào bộ nhớ như phiên bản website trước đã lưu. */
  function storeV2(change?: (input: V2) => void) {
    const input: V2 = structuredClone(savedV2);
    change?.(input);
    const { store, data } = fakeStore();
    const raw = JSON.stringify({ schemaVersion: 2, updatedAt: UPDATED, input });
    data.set(projectKey('cu'), raw);
    return { storage: new ProjectStorage(store), data, raw, input };
  }
  const load = (storage: ProjectStorage) => {
    const loaded = storage.load('cu');
    if (!loaded.ok) throw new Error(loaded.error);
    return loaded.input;
  };
  const urinal = (input: { drainage: { groups: { id: string; items: { fixture: string; countSource: string | null; manualCount: number | null }[] }[] } }, id: string) =>
    input.drainage.groups.find((group) => group.id === id)!.items.find((item) => item.fixture === 'urinal')!;

  it('dự án mẫu bản 2 nâng cấp sang bản 4, không ghi đè khi chỉ mở', () => {
    expect(savedV2.schemaVersion).toBe(2);
    const { storage, data, raw } = storeV2();
    const loaded = load(storage);
    expect(loaded.schemaVersion).toBe(4);
    expect(loaded.pump.booster.discharge.inside).toBe(52.48);
    expect(loaded.pump.booster.suction.inside).toBe(62.68);
    expect(loaded.pump.booster.discharge).not.toHaveProperty('insideMode');
    expect(loaded.pump.booster.discharge).not.toHaveProperty('outside');
    expect(loaded.pump.booster.discharge).not.toHaveProperty('wall');
    // Giữ nguyên thiết bị mưa đã lưu ở bản cũ.
    expect(loaded.storm).toEqual(savedV2.storm);
    // Phần còn lại trùng dự án mẫu bản 4.
    expect({ ...loaded, storm: createSampleProject().storm }).toEqual(createSampleProject());
    expect(storage.list()).toEqual([{ id: 'cu', name: 'Dự án mẫu', updatedAt: UPDATED }]);
    expect(data.get(projectKey('cu'))).toBe(raw);

    storage.save('cu', loaded);
    expect(JSON.parse(data.get(projectKey('cu'))!).schemaVersion).toBe(4);
    expect(load(storage)).toEqual(loaded);
  });

  it('nâng cấp bản 3 sang bản 4: tính đường kính trong từ D ngoài và bề dày khi insideMode là wall', () => {
    const v3 = structuredClone(createSampleProject()) as unknown as Record<string, unknown>;
    v3.schemaVersion = 3;
    const pump = v3.pump as Record<string, Record<string, Record<string, unknown>>>;
    pump.transfer.discharge = { ...pump.transfer.discharge, insideMode: 'direct', outside: null, wall: null };
    pump.transfer.suction = { ...pump.transfer.suction, insideMode: 'direct', outside: null, wall: null };
    pump.booster.discharge = { ...pump.booster.discharge, insideMode: 'wall', inside: null, outside: 60.3, wall: 3.91 };
    pump.booster.suction = { ...pump.booster.suction, insideMode: 'wall', inside: null, outside: 73, wall: 5.16 };
    const { store, data } = fakeStore();
    data.set(projectKey('v3'), JSON.stringify({ schemaVersion: 3, updatedAt: UPDATED, input: v3 }));
    const storage = new ProjectStorage(store);
    const loaded = storage.load('v3');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.input.schemaVersion).toBe(4);
    expect(loaded.input.pump.booster.discharge).toEqual({
      material: 'SUS 304',
      nominal: 50,
      inside: 52.48,
      c: 140,
      length: 15,
    });
    expect(loaded.input.pump.booster.suction).toEqual({
      material: 'SUS 304',
      nominal: 65,
      inside: 62.68,
      c: 140,
      length: 20,
    });
  });

  it('giữ nguyên số liệu người dùng đã sửa, bỏ các trường không còn', () => {
    const { storage } = storeV2((input) => {
      input.info.projectName = 'Đã sửa';
      input.water.areas[0].people = 700;
      input.water.areas[1].area = -5;
      input.tank.pumpStarts = 6;
      input.tank.roofTankCount = 2;
      input.tank.fireInRoof = 18;
      input.tank.fireRecovery = { volume: 200, hours: 3 };
      (input.tank as { roofTankOverride: number | null }).roofTankOverride = 60;
      (urinal(input, 'xi-gom') as { manualCount: number }).manualCount = 7;
    });
    const loaded = load(storage);
    expect(loaded.info.projectName).toBe('Đã sửa');
    expect(loaded.water.areas[0].people).toBe(700);
    expect(loaded.water.areas[1].area).toBe(-5);
    expect(loaded.tank).toMatchObject({ pumpStarts: 6, roofTankCount: 2, roofTankOverride: 60 });
    expect(Object.keys(loaded.tank)).not.toContain('fireInRoof');
    expect(Object.keys(loaded.tank)).not.toContain('fireRecovery');
    expect(JSON.stringify(loaded)).not.toContain('countedInTotal');
    // Số tiểu nhập tay khác 0 được giữ và nay được cộng vào tổng.
    expect(urinal(loaded, 'xi-gom')).toEqual({ fixture: 'urinal', countSource: null, manualCount: 7 });
    expect(urinal(loaded, 'xi-ngang').countSource).toBe('TOTAL');
    expect(calculateProject(loaded).sheets.c5.rows.find((row) => row.cell === 'F20')!.value).toBe(28);
  });

  it('tiểu của trục gom xí để 0 hoặc trống thì liên kết từ dòng tổng C.4; nhóm khác giữ nhập tay', () => {
    for (const manualCount of [0, null]) {
      const { storage } = storeV2((input) => {
        (urinal(input, 'xi-gom') as { manualCount: number | null }).manualCount = manualCount;
        Object.assign(urinal(input, 'xi-ngang'), { countSource: null, manualCount: 0 });
      });
      const loaded = load(storage);
      expect(urinal(loaded, 'xi-gom')).toMatchObject({ countSource: 'TOTAL', manualCount: null });
      expect(urinal(loaded, 'xi-ngang')).toMatchObject({ countSource: null, manualCount: 0 });
    }
  });

  it('bản 2 hỏng hoặc phiên bản không khớp: báo lỗi và giữ nguyên dữ liệu', () => {
    const { storage, data } = storeV2();
    const broken = [
      JSON.stringify({ schemaVersion: 2, input: { schemaVersion: 2, drainage: { groups: 5 } } }),
      JSON.stringify({ schemaVersion: 2, input: { schemaVersion: 2, drainage: { groups: [{ id: 'xi-gom', items: 5 }] } } }),
      JSON.stringify({ schemaVersion: 3, input: savedV2 }),
    ];
    for (const raw of broken) {
      data.set(projectKey('cu'), raw);
      expect(storage.load('cu').ok).toBe(false);
      expect(data.get(projectKey('cu'))).toBe(raw);
    }
  });
});
