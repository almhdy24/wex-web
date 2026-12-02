import React from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import Skeleton from '../common/Skeleton';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import { PAGE_AR } from './pageUi';
import styles from './PageState.module.css';

/**
 * Loading, missing (404) and error states of a stored page. The missing state is ONE generic message:
 * no policy text is ever shown when the API has no active page.
 * @param {{state: import('../../hooks/useStorePage').StorePageState, onRetry: () => void}} props
 */
export default function PageState({ state, onRetry }) {
  if (state.status === 'loading') {
    return (
      <div className={styles.card} aria-busy="true" role="status" aria-label="جارٍ التحميل">
        <Skeleton height="24px" width="55%" />
        <Skeleton height="14px" width="95%" />
        <Skeleton height="14px" width="88%" />
        <Skeleton height="14px" width="70%" />
      </div>
    );
  }
  if (state.status === 'missing') {
    return (
      <EmptyState
        icon={FileText}
        title={PAGE_AR.unavailable}
        action={<Link to="/"><Button variant="primary">{PAGE_AR.home}</Button></Link>}
      />
    );
  }
  if (state.status === 'error') {
    return <ErrorState title={PAGE_AR.unavailable} message={PAGE_AR.loadFailed} onRetry={onRetry} />;
  }
  return null;
}
