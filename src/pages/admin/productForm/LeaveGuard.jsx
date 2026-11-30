import React, { useContext, useEffect } from 'react';
import { UNSAFE_DataRouterContext as DataRouterContext, useBlocker } from 'react-router-dom';
import ConfirmDialog from '../../../components/admin/ConfirmDialog';
import { markDirty, clearDirty } from '../../../features/undo/unsavedStore';

function Blocker({ when }) {
  const blocker = useBlocker(when);
  return (
    <ConfirmDialog
      isOpen={blocker.state === 'blocked'}
      title="مغادرة الصفحة"
      description="توجد تغييرات غير محفوظة وستفقد عند المغادرة."
      confirmLabel="مغادرة"
      cancelLabel="البقاء"
      onConfirm={() => blocker.proceed?.()}
      onClose={() => blocker.reset?.()}
    />
  );
}

/** Unsaved-changes guard: browser unload everywhere, in-app navigation when a data router is present. */
export default function LeaveGuard({ when, message }) {
  const dataRouter = useContext(DataRouterContext);
  useEffect(() => {
    // An app update must not reload over unsaved edits (A43): the update bar asks first while this is set.
    if (!when) return undefined;
    markDirty('leave-guard');
    return () => clearDirty('leave-guard');
  }, [when]);
  useEffect(() => {
    if (!when) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = message; return message; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [when, message]);
  return dataRouter ? <Blocker when={when} /> : null;
}
