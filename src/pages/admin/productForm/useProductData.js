import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../../api/admin';
import { FALLBACK_GRADES } from './payload';

const unwrap = (r) => (r && r.data !== undefined ? r.data : r);

/** Loads the lookups of the product form (categories, brands, rate, admin spec schema, names) once. */
export default function useProductData() {
  const [state, setState] = useState({ categories: [], brands: [], rate: null, schemas: {}, grades: FALLBACK_GRADES, names: [], ready: false, schemaError: null });

  const loadSchema = useCallback(async () => {
    try {
      const res = await adminApi.getAdminSpecSchema();
      const map = {};
      (unwrap(res) || []).forEach((s) => { map[s.type] = s; });
      const grades = res?.meta?.condition_grades;
      setState((p) => ({ ...p, schemas: map, grades: Array.isArray(grades) && grades.length ? grades : p.grades, schemaError: null }));
    } catch (e) {
      setState((p) => ({ ...p, schemaError: e }));
    }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const [cats, brands, rates, prods] = await Promise.all([
        adminApi.getCategories().catch(() => ({ data: [] })),
        adminApi.getBrands().catch(() => ({ data: [] })),
        adminApi.getRates({ per_page: 1 }).catch(() => ({ data: [] })),
        adminApi.getProducts({ per_page: 100 }).catch(() => ({ data: [] })),
      ]);
      if (!live) return;
      const r = (rates.data || [])[0];
      setState((p) => ({
        ...p,
        categories: cats.data || [],
        brands: brands.data || [],
        rate: r ? Number(r.rate_sdg || r.rate) || null : null,
        names: (prods.data || []).map((x) => x.name),
        ready: true,
      }));
      loadSchema();
    })();
    return () => { live = false; };
  }, [loadSchema]);

  const addBrand = useCallback(async (name) => {
    const res = await adminApi.createBrand({ name, is_active: true });
    const b = unwrap(res);
    setState((p) => ({ ...p, brands: [...p.brands, b] }));
    return { value: String(b.id), label: b.name };
  }, []);

  return { ...state, reloadSchema: loadSchema, addBrand };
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
