// Pure rules for the silent server autosave. It may only ever write a DRAFT, and only to a product that
// is new or already a draft on the server, so it can never unpublish or un-archive anything.

/** Server status recorded right after a successful save (publish/archive/draft). */
export const statusAfterSave = (status) => status;

export function shouldAutosave({ dirty, saving, type, name, formStatus, pid, serverStatus }) {
  if (!dirty || saving || !type || String(name || '').trim().length < 3) return false;
  if (formStatus !== 'draft') return false;
  return !pid || serverStatus === 'draft';
}
