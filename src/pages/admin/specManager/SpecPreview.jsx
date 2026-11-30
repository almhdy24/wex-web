import React, { useEffect, useState } from 'react';
import { adminApi } from '../../../api/admin';
import SpecFieldRenderer from '../productForm/SpecFieldRenderer';
import { splitFields } from '../productForm/specModel';
import styles from './SpecManager.module.css';

/** The form this scope generates (GET /admin/spec-schema?type=), rendered with the real field renderer. */
export default function SpecPreview({ scopeKey, version }) {
  const [fields, setFields] = useState(null);
  const [specs, setSpecs] = useState({});
  useEffect(() => {
    let live = true;
    setFields(null);
    adminApi.getAdminSpecSchema({ type: scopeKey }).then((r) => { if (live) setFields((r.data || [])[0]?.fields || []); }).catch(() => live && setFields([]));
    return () => { live = false; };
  }, [scopeKey, version]);
  if (!fields) return <p className={styles.help}>جارٍ تحميل المعاينة...</p>;
  const { groups, privateFields } = splitFields(fields, specs);
  const all = [...groups, ...(privateFields.length ? [{ key: 'private', label: 'للإدارة فقط', fields: privateFields }] : [])];
  return (
    <div className={styles.preview}>
      {all.map((g) => (
        <fieldset key={g.key} className={styles.pvGroup}>
          <legend>{g.label}</legend>
          {g.fields.map((f) => (
            <SpecFieldRenderer key={f.key} field={f} specs={specs} onChange={(k, v) => setSpecs((s) => ({ ...s, [k]: v }))} onOther={(k, t) => setSpecs((s) => ({ ...s, [`${k}_other`]: t }))} />
          ))}
        </fieldset>
      ))}
      {all.length === 0 ? <p className={styles.help}>لا توجد حقول.</p> : null}
    </div>
  );
}
