import React from 'react';
import { getOrderStatusInfo, getStockStatusInfo, getProofStatusInfo } from '../../utils/formatters';
import Tag from './Tag';

const TONE = { success: 'success', warning: 'warning', danger: 'danger', info: 'primary', neutral: 'neutral' };

/**
 * StatusPill: one wording for statuses across store, orders and admin (labels from formatters, which follow
 * the glossary list). Pass `kind` + `status`, or `tone` + children for a custom label.
 *
 * @param {object} props
 * @param {'order'|'stock'|'proof'} [props.kind]
 * @param {string} [props.status]
 * @param {'neutral'|'primary'|'success'|'warning'|'danger'} [props.tone]
 * @param {React.ReactNode} [props.children]
 * @param {string} [props.className]
 */
export default function StatusPill({ kind = 'order', status, tone, children, className = '' }) {
  if (children !== undefined && children !== null) {
    return <Tag tone={tone || 'neutral'} className={className}>{children}</Tag>;
  }
  const info = kind === 'stock' ? getStockStatusInfo(status) : kind === 'proof' ? getProofStatusInfo(status) : getOrderStatusInfo(status);
  return <Tag tone={tone || TONE[info.variant] || 'neutral'} className={className}>{info.label}</Tag>;
}
