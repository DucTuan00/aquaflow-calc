// Điều hướng giữa các mục bằng hash; kèm khả năng nhảy tới đúng một ô của bảng tính.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import type { SheetId } from '../types/waterSystem';

export type PageId = 'c0' | SheetId | 'schematic' | 'database';

const PAGES: readonly PageId[] = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'schematic', 'database'];

interface Location {
  page: PageId;
  /** Khóa ô cần cuộn tới (ví dụ "c1.J18"); `n` tăng để nhảy lại cùng một ô. */
  focus: { key: string; n: number } | null;
}

interface NavigationValue extends Location {
  navigate: (page: PageId, key?: string) => void;
}

const NavigationContext = createContext<NavigationValue | null>(null);

export function useNavigation(): NavigationValue {
  const value = useContext(NavigationContext);
  if (!value) throw new Error('useNavigation phải nằm trong NavigationProvider');
  return value;
}

function pageFromHash(): PageId {
  const page = window.location.hash.replace(/^#\/?/, '') as PageId;
  return PAGES.includes(page) ? page : 'c0';
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<Location>(() => ({ page: pageFromHash(), focus: null }));

  useEffect(() => {
    const onHashChange = () => {
      const page = pageFromHash();
      setLocation((current) => (current.page === page ? current : { page, focus: null }));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((page: PageId, key?: string) => {
    setLocation((current) => ({ page, focus: key ? { key, n: (current.focus?.n ?? 0) + 1 } : null }));
    window.location.hash = `/${page}`;
  }, []);

  return <NavigationContext.Provider value={{ ...location, navigate }}>{children}</NavigationContext.Provider>;
}
