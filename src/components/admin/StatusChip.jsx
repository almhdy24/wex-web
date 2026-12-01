import React from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  UserCheck,
  User,
} from 'lucide-react';
import { statusMeta, ORDER_STATUS_META } from '../../features/orders/eventTypes';
import styles from './StatusChip.module.css';

const DOMAIN_MAP = {
  account: {
    active: { label: 'نشط', variant: 'success', icon: CheckCircle2 },
    inactive: { label: 'معطل', variant: 'danger', icon: XCircle },
  },
  visibility: {
    active: { label: 'معروض', variant: 'success', icon: CheckCircle2 },
    inactive: { label: 'مخفي', variant: 'neutral', icon: XCircle },
  },
  role: {
    admin: { label: 'مدير النظام', variant: 'warning', icon: ShieldCheck },
    staff: { label: 'طاقم العمل', variant: 'info', icon: UserCheck },
    customer: { label: 'عميل', variant: 'neutral', icon: User },
  },
  proof: {
    pending: { label: 'قيد المراجعة', variant: 'warning', icon: Clock },
    approved: { label: 'مقبول', variant: 'success', icon: CheckCircle2 },
    rejected: { label: 'مرفوض', variant: 'danger', icon: XCircle },
  },
  order: ORDER_STATUS_META,
};

const DEFAULT_MAP = {
  ...DOMAIN_MAP.order,
  ...DOMAIN_MAP.proof,
  admin: { label: 'مدير نظام', variant: 'primary', icon: ShieldCheck },
  staff: { label: 'طاقم عمل', variant: 'info', icon: UserCheck },
  customer: { label: 'عميل', variant: 'neutral', icon: User },
  active: { label: 'معروض', variant: 'success', icon: CheckCircle2 },
  inactive: { label: 'مخفي', variant: 'neutral', icon: XCircle },
};

/**
 * StatusChip
 * Accessible status indicator combining text, semantic color, and an SVG icon.
 * Supports domains: order, proof, role, visibility, account.
 */
export default function StatusChip({
  status,
  domain,
  label,
  variant,
  icon: CustomIcon,
  size = 'md',
}) {
  const domainConfig = domain && DOMAIN_MAP[domain] ? DOMAIN_MAP[domain][status] : null;
  const config = domainConfig || DEFAULT_MAP[status];

  // Unknown status: the raw value in a neutral chip (and one console warning), never a generic 'unknown' label.
  const unknown = !config && !label && status ? statusMeta(status) : null;
  const finalLabel = label || config?.label || unknown?.label || status || '—';
  const finalVariant = variant || config?.variant || config?.color || 'neutral';
  const Icon = CustomIcon || config?.icon || null;

  return (
    <span className={`${styles.chip} ${styles[finalVariant]} ${styles[size]}`}>
      {Icon && (
        <Icon
          size={size === 'sm' ? 12 : 14}
          className={styles.icon}
          strokeWidth={2}
          aria-hidden="true"
        />
      )}
      <span className={styles.label}>{finalLabel}</span>
    </span>
  );
}
