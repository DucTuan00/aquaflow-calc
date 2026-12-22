// Nơi duy nhất đọc/ghi localStorage. Mỗi dự án một khóa riêng, chỉ lưu dữ liệu đầu vào;
// kết quả luôn được tính lại khi mở.
import { parseStoredProject } from '../engine/validation';
import type { ProjectInput } from '../types/waterSystem';

export const PREFIX = 'aquaflow:';
const INDEX_KEY = `${PREFIX}index`;
const INDEX_BACKUP_KEY = `${PREFIX}index-hong`;
const ACTIVE_KEY = `${PREFIX}active`;
const PROJECT_PREFIX = `${PREFIX}project:`;

export const UNNAMED_PROJECT = 'Dự án chưa đặt tên';

export interface ProjectMeta {
  id: string;
  name: string;
  updatedAt: string;
}

export type SaveResult = { ok: true; updatedAt: string } | { ok: false; error: string };
export type LoadResult = { ok: true; input: ProjectInput; updatedAt: string } | { ok: false; error: string };

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

const BLOCKED = 'Trình duyệt đang chặn bộ nhớ cục bộ';

/** localStorage của trình duyệt, hoặc null khi bị chặn. */
export function browserStorage(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const projectKey = (id: string) => `${PROJECT_PREFIX}${id}`;

const isMeta = (item: unknown): item is ProjectMeta => {
  const meta = item as ProjectMeta | null;
  return typeof meta?.id === 'string' && typeof meta.name === 'string' && typeof meta.updatedAt === 'string';
};

export class ProjectStorage {
  constructor(private readonly store: KeyValueStore | null) {}

  private read(key: string): string | null {
    try {
      return this.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): string | null {
    if (!this.store) return BLOCKED;
    try {
      this.store.setItem(key, value);
      return null;
    } catch (error) {
      const full = error instanceof Error && /quota/i.test(`${error.name} ${error.message}`);
      return full ? 'Bộ nhớ cục bộ của trình duyệt đã đầy' : BLOCKED;
    }
  }

  private storedIds(): string[] {
    if (!this.store) return [];
    try {
      const ids: string[] = [];
      for (let i = 0; i < this.store.length; i += 1) {
        const key = this.store.key(i);
        if (key?.startsWith(PROJECT_PREFIX)) ids.push(key.slice(PROJECT_PREFIX.length));
      }
      return ids;
    } catch {
      return [];
    }
  }

  /** Danh sách dự án, mới sửa trước. Danh mục hỏng được dựng lại từ các khóa dự án. */
  list(): ProjectMeta[] {
    const raw = this.read(INDEX_KEY);
    let index: ProjectMeta[] = [];
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('not an array');
        index = parsed.filter(isMeta);
      } catch {
        this.write(INDEX_BACKUP_KEY, raw);
      }
    }
    const stored = new Set(this.storedIds());
    const known = new Set(index.map((item) => item.id));
    const orphans = [...stored]
      .filter((id) => !known.has(id))
      .map((id): ProjectMeta => {
        const loaded = this.load(id);
        return loaded.ok
          ? { id, name: loaded.input.info.projectName || UNNAMED_PROJECT, updatedAt: loaded.updatedAt }
          : { id, name: 'Dự án không đọc được', updatedAt: '' };
      });
    return [...index.filter((item) => stored.has(item.id)), ...orphans].sort((x, y) =>
      y.updatedAt.localeCompare(x.updatedAt),
    );
  }

  load(id: string): LoadResult {
    const raw = this.read(projectKey(id));
    if (raw === null) return { ok: false, error: this.store ? 'Không tìm thấy dữ liệu dự án' : BLOCKED };
    try {
      const record = JSON.parse(raw) as { schemaVersion?: unknown; updatedAt?: unknown; input?: unknown };
      const input = parseStoredProject(record.input);
      // Phiên bản ghi ở ngoài phải khớp với phiên bản của chính dữ liệu đã lưu (trước khi chuyển đổi).
      const stored = (record.input as { schemaVersion?: unknown } | null | undefined)?.schemaVersion;
      if (!input || record.schemaVersion !== stored) {
        return { ok: false, error: 'Dữ liệu dự án bị hỏng hoặc thuộc phiên bản khác' };
      }
      return { ok: true, input, updatedAt: String(record.updatedAt ?? '') };
    } catch {
      return { ok: false, error: 'Dữ liệu dự án bị hỏng' };
    }
  }

  save(id: string, input: ProjectInput, now = new Date()): SaveResult {
    const updatedAt = now.toISOString();
    const record = JSON.stringify({ schemaVersion: input.schemaVersion, updatedAt, input });
    const error = this.write(projectKey(id), record);
    if (error) return { ok: false, error };

    const meta: ProjectMeta = { id, name: input.info.projectName.trim() || UNNAMED_PROJECT, updatedAt };
    const indexError = this.write(INDEX_KEY, JSON.stringify([meta, ...this.list().filter((item) => item.id !== id)]));
    return indexError ? { ok: false, error: indexError } : { ok: true, updatedAt };
  }

  remove(id: string): void {
    const rest = this.list().filter((item) => item.id !== id);
    try {
      this.store?.removeItem(projectKey(id));
    } catch {
      return;
    }
    this.write(INDEX_KEY, JSON.stringify(rest));
    if (this.activeId() === id) this.store?.removeItem(ACTIVE_KEY);
  }

  activeId(): string | null {
    return this.read(ACTIVE_KEY);
  }

  setActiveId(id: string): void {
    this.write(ACTIVE_KEY, id);
  }
}
