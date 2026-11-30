import { describe, it, expect } from 'vitest';
import { shouldAutosave, statusAfterSave } from '../pages/admin/productForm/autosaveGuard';

const base = { dirty: true, saving: false, type: 'laptop', name: 'HP ProBook', formStatus: 'draft', pid: null, serverStatus: null };

describe('autosave never unpublishes', () => {
  it('autosaves a new draft', () => {
    expect(shouldAutosave(base)).toBe(true);
  });
  it('does not autosave after publish with a failed image upload (server status now published)', () => {
    const server = statusAfterSave('published'); // what useProductSave records after persist()
    expect(shouldAutosave({ ...base, pid: 7, serverStatus: server, formStatus: 'draft' })).toBe(false);
  });
  it('does not autosave archived products or when the form is not draft', () => {
    expect(shouldAutosave({ ...base, pid: 7, serverStatus: 'archived' })).toBe(false);
    expect(shouldAutosave({ ...base, formStatus: 'published' })).toBe(false);
  });
  it('autosaves an existing draft, not while saving or when clean', () => {
    expect(shouldAutosave({ ...base, pid: 7, serverStatus: 'draft' })).toBe(true);
    expect(shouldAutosave({ ...base, saving: true })).toBe(false);
    expect(shouldAutosave({ ...base, dirty: false })).toBe(false);
  });
});
