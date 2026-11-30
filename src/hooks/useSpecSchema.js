import { useEffect, useState } from 'react';
import { catalogApi } from '../api/catalog';

/**
 * @typedef {{value: string, label: string, explain: string}} ConditionGrade
 */

/**
 * Public spec schema (field labels, types, groups) and the condition-grade texts, from GET /spec-schema
 * (meta.condition_grades). Cached 5 minutes; failure leaves empty lists, the page degrades to flat rows
 * and hides the grade chip (its explanation text must come from the API, never from the client).
 *
 * @param {string|null|undefined} type product subtype key or product type
 * @returns {{fields: Array<{key:string,label:string,type:string,group?:string|null}>, grades: ConditionGrade[], loaded: boolean}}
 */
export function useSpecSchema(type) {
  const [state, setState] = useState({ fields: [], grades: [], loaded: false });
  useEffect(() => {
    if (!type) return undefined;
    let alive = true;
    catalogApi.getSpecSchema(type)
      .then((res) => {
        if (!alive) return;
        const data = res?.data;
        const schemas = Array.isArray(data) ? data : data ? [data] : [];
        const fields = schemas.flatMap((s) => (Array.isArray(s?.fields) ? s.fields : []));
        const grades = Array.isArray(res?.meta?.condition_grades) ? res.meta.condition_grades : [];
        setState({ fields, grades, loaded: true });
      })
      .catch(() => {
        if (alive) setState({ fields: [], grades: [], loaded: true });
      });
    return () => {
      alive = false;
    };
  }, [type]);
  return state;
}
