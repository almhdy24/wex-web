import React from 'react';
import { resolveSegments } from '../../content/policies';
import { POLICY_UI } from '../../content/policies/ui';
import styles from './Policy.module.css';

/**
 * Renders one text of the policy content. Unknown owner facts show as a visibly marked placeholder
 * (never as plain text), so an unconfirmed value cannot be read as a fact.
 */
export default function PolicyText({ text, ctx }) {
  const segs = resolveSegments(text, ctx);
  return segs.map((s, i) => {
    if (s.t === 'text') return <React.Fragment key={i}>{s.v}</React.Fragment>;
    if (s.t === 'value') return <bdi key={i}>{s.v}</bdi>;
    return (
      <mark key={i} className={styles.todoInline} data-todo-owner={s.k} title={POLICY_UI[ctx.lang].todo}>
        {`[${POLICY_UI[ctx.lang].todo}: ${s.label}]`}
      </mark>
    );
  });
}
