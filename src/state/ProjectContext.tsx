// Nguồn dữ liệu duy nhất của ứng dụng: dự án đang mở, kết quả tính và việc tự lưu.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createEmptyProject, createSampleProject, newId } from '../constants/defaults';
import { type Calculation, calculateProject } from '../engine/calculations';
import { browserStorage, type ProjectMeta, projectKey, ProjectStorage } from '../services/projectStorage';
import type { ProjectInput } from '../types/waterSystem';
import { setAt } from './paths';

export type SaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; at: string }
  | { status: 'error'; error: string };

export type ProjectKind = 'empty' | 'sample';

interface OpenProject {
  id: string;
  input: ProjectInput;
}

interface InitialProject extends OpenProject {
  needsSave: boolean;
  updatedAt: string | null;
  notices: string[];
}

export interface ProjectContextValue extends OpenProject {
  calculation: Calculation;
  saveState: SaveState;
  /** Tab khác vừa sửa hoặc xóa dự án đang mở: tab này ngừng tự lưu. */
  conflict: boolean;
  /** Lỗi đọc dữ liệu đã lưu, hiện cho đến khi người dùng đóng. */
  notices: string[];
  dismissNotices: () => void;
  setValue: (path: string, value: unknown) => void;
  update: (recipe: (draft: ProjectInput) => void) => void;
  listProjects: () => ProjectMeta[];
  /** Ghi ngay phần đang chờ; false = không lưu được. */
  flush: () => boolean;
  createProject: (kind: ProjectKind) => void;
  /** Trả thông báo lỗi nếu không mở được. */
  openProject: (id: string) => string | null;
  deleteProject: (id: string) => void;
  reloadProject: () => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function useProject(): ProjectContextValue {
  const value = useContext(ProjectContext);
  if (!value) throw new Error('useProject phải nằm trong ProjectProvider');
  return value;
}

const template = (kind: ProjectKind) => (kind === 'sample' ? createSampleProject() : createEmptyProject());

/** Chỉ đọc, không ghi (chạy được hai lần trong StrictMode). */
function openInitial(storage: ProjectStorage): InitialProject {
  const notices: string[] = [];
  const list = storage.list();
  const active = storage.activeId();
  const candidates = [...new Set([...(active ? [active] : []), ...list.map((item) => item.id)])];
  for (const id of candidates) {
    const loaded = storage.load(id);
    if (loaded.ok) return { id, input: loaded.input, needsSave: false, updatedAt: loaded.updatedAt, notices };
    const name = list.find((item) => item.id === id)?.name ?? id;
    notices.push(`Không mở được dự án "${name}": ${loaded.error}. Dữ liệu được giữ nguyên trong trình duyệt, không bị xóa.`);
  }
  return { id: newId(), input: createSampleProject(), needsSave: true, updatedAt: null, notices };
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [storage] = useState(() => new ProjectStorage(browserStorage()));
  const [initial] = useState(() => openInitial(storage));
  const [project, setProject] = useState<OpenProject>({ id: initial.id, input: initial.input });
  const [saveState, setSaveState] = useState<SaveState>(
    initial.updatedAt ? { status: 'saved', at: initial.updatedAt } : { status: 'idle' },
  );
  const [conflict, setConflict] = useState(false);
  const [notices, setNotices] = useState(initial.notices);

  const projectRef = useRef(project);
  /** Bản đầu vào đã nằm trong bộ nhớ; khác bản hiện tại nghĩa là còn phải lưu. */
  const savedRef = useRef<ProjectInput | null>(initial.needsSave ? null : initial.input);
  const conflictRef = useRef(false);

  const flush = useCallback(() => {
    const { id, input } = projectRef.current;
    if (conflictRef.current || input === savedRef.current) return true;
    const result = storage.save(id, input);
    if (!result.ok) {
      setSaveState({ status: 'error', error: result.error });
      return false;
    }
    savedRef.current = input;
    setSaveState({ status: 'saved', at: result.updatedAt });
    return true;
  }, [storage]);

  useEffect(() => {
    projectRef.current = project;
    if (conflict || project.input === savedRef.current) return undefined;
    setSaveState({ status: 'saving' });
    const timer = window.setTimeout(flush, 400);
    return () => window.clearTimeout(timer);
  }, [project, conflict, flush]);

  useEffect(() => {
    storage.setActiveId(project.id);
  }, [storage, project.id]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== projectKey(projectRef.current.id)) return;
      conflictRef.current = true;
      setConflict(true);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('storage', onStorage);
    };
  }, [flush]);

  /** Chuyển sang một dự án khác; `saved` = dữ liệu đó đã nằm trong bộ nhớ. */
  const show = useCallback((next: OpenProject, saved: boolean, state: SaveState) => {
    projectRef.current = next;
    savedRef.current = saved ? next.input : null;
    conflictRef.current = false;
    setConflict(false);
    setSaveState(state);
    setProject(next);
  }, []);

  const createProject = useCallback(
    (kind: ProjectKind) => {
      flush();
      const next = { id: newId(), input: template(kind) };
      const result = storage.save(next.id, next.input);
      show(next, result.ok, result.ok ? { status: 'saved', at: result.updatedAt } : { status: 'error', error: result.error });
    },
    [flush, show, storage],
  );

  const openProject = useCallback(
    (id: string) => {
      if (id === projectRef.current.id && !conflictRef.current) return null;
      flush();
      const loaded = storage.load(id);
      if (!loaded.ok) return loaded.error;
      show({ id, input: loaded.input }, true, { status: 'saved', at: loaded.updatedAt });
      return null;
    },
    [flush, show, storage],
  );

  /** Mở dự án đọc được đầu tiên; không còn dự án nào thì tạo dự án mẫu. */
  const openAny = useCallback(() => {
    for (const item of storage.list()) {
      const loaded = storage.load(item.id);
      if (loaded.ok) {
        show({ id: item.id, input: loaded.input }, true, { status: 'saved', at: loaded.updatedAt });
        return;
      }
    }
    const next = { id: newId(), input: createSampleProject() };
    const result = storage.save(next.id, next.input);
    show(next, result.ok, result.ok ? { status: 'saved', at: result.updatedAt } : { status: 'error', error: result.error });
  }, [show, storage]);

  const deleteProject = useCallback(
    (id: string) => {
      const current = id === projectRef.current.id;
      // Không để lần tự lưu đang chờ ghi lại dự án vừa xóa.
      if (current) savedRef.current = projectRef.current.input;
      storage.remove(id);
      if (current) openAny();
      else setSaveState((state) => ({ ...state }));
    },
    [openAny, storage],
  );

  const reloadProject = useCallback(() => {
    const { id } = projectRef.current;
    const loaded = storage.load(id);
    if (loaded.ok) show({ id, input: loaded.input }, true, { status: 'saved', at: loaded.updatedAt });
    else openAny();
  }, [openAny, show, storage]);

  const setValue = useCallback((path: string, value: unknown) => {
    setProject((current) => ({ ...current, input: setAt(current.input, path, value) }));
  }, []);

  const update = useCallback((recipe: (draft: ProjectInput) => void) => {
    setProject((current) => {
      const draft = structuredClone(current.input);
      recipe(draft);
      return { ...current, input: draft };
    });
  }, []);

  const listProjects = useCallback(() => storage.list(), [storage]);
  const dismissNotices = useCallback(() => setNotices([]), []);
  const calculation = useMemo(() => calculateProject(project.input), [project.input]);

  const value: ProjectContextValue = {
    ...project,
    calculation,
    saveState,
    conflict,
    notices,
    dismissNotices,
    setValue,
    update,
    listProjects,
    flush,
    createProject,
    openProject,
    deleteProject,
    reloadProject,
  };
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
