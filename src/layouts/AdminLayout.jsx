import React, { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { trackFormEdits, clearAllDirty } from '../features/undo/unsavedStore';
import { isAdminDetailRoute } from '../app/adminRoutes';
import AdminShell from '../components/admin/AdminShell';
import UndoBar from '../features/undo/UndoBar';
import UpdateToast from '../components/admin/UpdateToast';
import '../admin/adminErrors.js'; // registers the admin error wording for the API client (errorHook.js)
import '../styles/admin.css';

/**
 * AdminLayout
 * Root administrative layout wrapping nested routes inside the isolated .admin-root scope.
 */
export default function AdminLayout() {
  const rootRef = useRef(null);
  const location = useLocation();
  // Forms with unsaved edits block the update reload (A43); leaving the page drops them.
  useEffect(() => trackFormEdits(rootRef.current), []);
  useEffect(() => { clearAllDirty(); }, [location.pathname]);
  return (
    <div className="admin-root" ref={rootRef} data-detail={isAdminDetailRoute(location.pathname) ? 'true' : undefined}>
      <AdminShell>
        <Outlet />
      </AdminShell>
      <UndoBar />
      <UpdateToast />
    </div>
  );
}
