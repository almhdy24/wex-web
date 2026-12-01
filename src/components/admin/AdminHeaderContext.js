import { createContext, useContext, useEffect } from 'react';

/** The page can hand the admin header its own title (e.g. the order number) and a status chip. */
export const AdminHeaderContext = createContext(() => {});

/** useAdminHeader({ title, status }) while the page is mounted; pass null to keep the route title. */
export function useAdminHeader(header) {
  const set = useContext(AdminHeaderContext);
  const title = header?.title ?? null;
  const status = header?.status ?? null;
  useEffect(() => {
    set(title ? { title, status } : null);
    return () => set(null);
  }, [set, title, status]);
}
