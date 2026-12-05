import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../../api/admin';
import { FALLBACK_GRADES } from './payload';
import { normalizeSchemas } from './schemaShape';
import { roundingStepFrom } from '../../../features/products/finalPrice';

const unwrap = (r) => (r && r.data !== undefined ? r.data : r);

/** Loads the lookups of the product form; each lookup keeps its own error so the UI can offer a retry. */
export default function useProductData() {
  const [state, setState] = useState({ categories: [], brands: [], rate: null, step: null, schemas: {}, grades: FALLBACK_GRADES, schemaReady: false, schemaError: null, lookupErrors: {} });
  const fail = (k, e) => setState((p) => ({ ...p, lookupErrors: { ...p.lookupErrors, [k]: e } }));
  const ok = (k) => setState((p) => (p.lookupErrors[k] ? { ...p, lookupErrors: { ...p.lookupErrors, [k]: null } } : p));

  const loadSchema = useCallback(async () => {
    try {
      const res = await adminApi.getAdminSpecSchema();
      const map = {};
      normalizeSchemas(unwrap(res) || []).forEach((s) => { map[s.type] = s; });
      const grades = res?.meta?.condition_grades;
      setState((p) => ({ ...p, schemas: map, schemaReady: true, grades: Array.isArray(grades) && grades.length ? grades : p.grades, schemaError: null }));
    } catch (e) {
      setState((p) => ({ ...p, schemaReady: true, schemaError: e }));
    }
  }, []);

  const loadLookups = useCallback(() => {
    adminApi.getCategories().then((r) => { setState((p) => ({ ...p, categories: r.data || [] })); ok('categories'); }).catch((e) => fail('categories', e));
    adminApi.getBrands().then((r) => { setState((p) => ({ ...p, brands: r.data || [] })); ok('brands'); }).catch((e) => fail('brands', e));
    adminApi.getRates({ per_page: 1 }).then((r) => {
      const x = (r.data || [])[0];
      setState((p) => ({ ...p, rate: x ? Number(x.rate_sdg || x.rate) || null : null }));
      ok('rate');
    }).catch((e) => fail('rate', e));
    // Rounding step for the final-price preview. Secondary: without it the preview shows the unrounded value.
    adminApi.getSettings().then((r) => setState((p) => ({ ...p, step: roundingStepFrom(unwrap(r)) }))).catch(() => {});
  }, []);

  useEffect(() => { loadLookups(); loadSchema(); }, [loadLookups, loadSchema]);

  const addBrand = useCallback(async (name) => {
    const res = await adminApi.createBrand({ name, is_active: true });
    const b = unwrap(res);
    setState((p) => ({ ...p, brands: [...p.brands, b] }));
    return { value: String(b.id), label: b.name };
  }, []);

  const failed = Object.values(state.lookupErrors).some(Boolean);
  return { ...state, reloadSchema: loadSchema, retryLookups: loadLookups, lookupFailed: failed, addBrand };
}

/** Lightweight duplicate-name check: debounced server search instead of preloading 100 products. */
export function useSimilarNames(name, enabled = true) {
  const [names, setNames] = useState([]);
  useEffect(() => {
    const q = String(name || '').trim();
    if (!enabled || q.length < 5) { setNames([]); return undefined; }
    let live = true;
    const t = window.setTimeout(() => {
      adminApi.getProducts({ q: q.slice(0, 30), per_page: 5 }).then((r) => live && setNames((r.data || []).map((p) => p.name))).catch(() => live && setNames([]));
    }, 600);
    return () => { live = false; window.clearTimeout(t); };
  }, [name, enabled]);
  return names;
}

/** Fields + type list for the chosen product type. */
export function useTypeSchema(schemas, type, subcategory) {
  return useMemo(() => {
    const item = schemas[type] || null;
    const typeDefs = (item?.types || []).map((t) => {
      const meta = (item.subtypes || []).find((s) => s.value === t.key);
      return { ...t, active: meta ? meta.is_active !== false : true };
    });
    let fields = item?.fields || [];
    if (type === 'accessory' && subcategory) fields = typeDefs.find((t) => t.key === subcategory)?.fields || fields;
    return { item, fields, typeDefs, label: item?.label || '' };
  }, [schemas, type, subcategory]);
}
