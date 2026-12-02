import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, X, Copy, Check, Info } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError } from '../../api/errorMapper';
import { adminAr } from '../../content/admin.ar';
import { formatRelativeTime } from '../../utils/formatters';
import { copyText } from '../../utils/apiToast';
import {
  normalizeRef, refError, buildErrorQuery, formatKhartoum24, statusTone, statusText, platformLabel,
  STATUS_OPTIONS, PLATFORM_OPTIONS,
} from '../../features/errorLog/errorLogLogic';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Input from '../../components/common/Input';
import StatusChip from '../../components/admin/StatusChip';
import ErrorState from '../../components/common/ErrorState';
import Page from '../../components/common/Page';
import styles from './AdminErrorLogPage.module.css';

const T = adminAr.errorLog;
const EMPTY_FILTERS = { status: '', endpoint: '', dateFrom: '', dateTo: '', appVersion: '', platform: '' };

function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  const onClick = async () => {
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    }
  };
  return (
    <button type="button" className={styles.copyBtn} onClick={onClick} aria-label={T.copy}>
      {done ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span>{done ? T.copied : T.copy}</span>
    </button>
  );
}

function Row({ label, children }) {
  return (
    <div className={styles.row}>
      <dt className={styles.rowLabel}>{label}</dt>
      <dd className={styles.rowValue}>{children}</dd>
    </div>
  );
}

function DetailCard({ event }) {
  const endpoint = `${event.method} ${event.path}`;
  return (
    <section className={styles.card} data-testid="error-detail" aria-label={T.detailTitle}>
      <h2 className={styles.cardTitle}>{T.detailTitle}</h2>
      <dl className={styles.rows}>
        <Row label={T.time}>
          <span className={styles.ltr} dir="ltr">{formatKhartoum24(event.created_at)}</span>
          <span className={styles.muted}>{formatRelativeTime(event.created_at)}</span>
        </Row>
        <Row label={T.endpoint}>
          <bdi className={styles.ltr} dir="ltr">{endpoint}</bdi>
          <CopyButton text={endpoint} />
        </Row>
        <Row label={T.status}><StatusChip variant={statusTone(event.status)} label={statusText(event.status)} /></Row>
        <Row label={T.exception}><bdi className={styles.ltr} dir="ltr">{event.exception_class}</bdi></Row>
        <Row label={T.message}>{event.safe_message}</Row>
        <Row label={T.user}>
          {event.user
            ? <Link className={styles.link} to={`/admin/customers?id=${event.user.id}`} aria-label={`${T.openCustomer}: ${event.user.name}`}>{event.user.name}</Link>
            : T.guest}
        </Row>
        <Row label={T.appVersion}><bdi className={styles.ltr} dir="ltr">{event.app_version || '—'}</bdi></Row>
        <Row label={T.platform}>{platformLabel(event.platform)}</Row>
        <Row label={T.duration}>
          <bdi dir="ltr">{event.duration_ms}</bdi> {T.durationUnit}
        </Row>
        {event.repeat_count > 0 ? <Row label={T.repeatLabel}>{T.repeat.replace('{count}', event.repeat_count)}</Row> : null}
      </dl>
      {event.hint_ar ? (
        <div className={styles.hint} role="note">
          <Info size={18} aria-hidden="true" className={styles.hintIcon} />
          <div>
            <strong className={styles.hintTitle}>{T.hintTitle}</strong>
            <p className={styles.hintText}>{event.hint_ar}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default function AdminErrorLogPage() {
  const [refInput, setRefInput] = useState('');
  const [refMsg, setRefMsg] = useState('');
  const [lookup, setLookup] = useState({ state: 'idle', event: null, message: '' });
  const lookupSeq = useRef(0);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const dEndpoint = useDebounced(filters.endpoint);
  const dVersion = useDebounced(filters.appVersion);
  const dateMsg = filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo ? T.dateOrder : '';
  const query = useMemo(
    () => buildErrorQuery({ ...filters, endpoint: dEndpoint, appVersion: dVersion }),
    [filters, dEndpoint, dVersion]
  );
  const queryKey = JSON.stringify(query);

  const [list, setList] = useState({ rows: [], loading: true, more: false, cursor: null, error: null, loadingMore: false });
  const listSeq = useRef(0);

  const load = useCallback(async (cursor = '') => {
    if (dateMsg) return;
    const seq = ++listSeq.current;
    setList((s) => ({ ...s, loading: !cursor, loadingMore: Boolean(cursor), error: null }));
    try {
      const res = await adminApi.listErrorEvents(cursor ? { ...query, cursor } : query);
      if (seq !== listSeq.current) return;
      const rows = Array.isArray(res.data) ? res.data : [];
      const next = res.meta?.next_cursor || null;
      setList((s) => ({
        rows: cursor ? s.rows.concat(rows) : rows, loading: false, loadingMore: false,
        more: Boolean(res.meta?.has_more) && Boolean(next), cursor: next, error: null,
      }));
    } catch (err) {
      if (seq !== listSeq.current) return;
      setList((s) => ({ ...s, loading: false, loadingMore: false, error: describeApiError(err, T.loadFailed).message }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, dateMsg]);

  useEffect(() => { load(); }, [load]);

  const search = async (e) => {
    e?.preventDefault?.();
    const ref = normalizeRef(refInput);
    const msg = refError(ref);
    setRefMsg(msg);
    if (msg) return;
    setRefInput(ref);
    const seq = ++lookupSeq.current;
    setLookup({ state: 'loading', event: null, message: '' });
    try {
      const res = await adminApi.getErrorEvent(ref);
      if (seq !== lookupSeq.current) return;
      setLookup({ state: 'found', event: res.data, message: '' });
    } catch (err) {
      if (seq !== lookupSeq.current) return;
      if (err?.status === 404) setLookup({ state: 'notfound', event: null, message: T.notFound });
      else setLookup({ state: 'error', event: null, message: describeApiError(err, T.loadFailed).message });
    }
  };

  const clear = () => {
    lookupSeq.current += 1;
    setRefInput('');
    setRefMsg('');
    setLookup({ state: 'idle', event: null, message: '' });
  };

  const setF = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const filtersActive = Object.values(filters).some(Boolean);

  return (
    <Page className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>{T.title}</h1>
        <p className={styles.subtitle}>{T.subtitle}</p>
      </header>

      <form className={styles.searchForm} onSubmit={search} noValidate>
        <Input
          id="el-ref"
          label={T.searchLabel}
          value={refInput}
          onChange={(e) => { setRefInput(e.target.value); if (refMsg) setRefMsg(''); }}
          placeholder={T.searchPlaceholder}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          error={refMsg || undefined}
          helperText={refMsg ? undefined : T.help}
        />
        <div className={styles.searchActions}>
          <Button type="submit" icon={Search} loading={lookup.state === 'loading'}>{T.searchButton}</Button>
          <Button type="button" variant="outline" icon={X} onClick={clear} disabled={!refInput && lookup.state === 'idle'}>{T.clearButton}</Button>
        </div>
      </form>

      {lookup.state === 'loading' ? <p className={styles.status} role="status">{T.loading}</p> : null}
      {lookup.state === 'notfound' ? <p className={styles.notFound} role="status">{lookup.message}</p> : null}
      {lookup.state === 'error' ? <ErrorState message={lookup.message} onRetry={search} /> : null}
      {lookup.state === 'found' ? <DetailCard event={lookup.event} /> : null}

      <section className={styles.recent} aria-labelledby="el-recent">
        <h2 id="el-recent" className={styles.sectionTitle}>{T.recentTitle}</h2>
        <div className={styles.filters}>
          <Select id="el-status" label={T.filterStatus} value={filters.status} onChange={setF('status')} options={STATUS_OPTIONS} />
          <Select id="el-platform" label={T.filterPlatform} value={filters.platform} onChange={setF('platform')} options={PLATFORM_OPTIONS} />
          <Input id="el-endpoint" label={T.filterEndpoint} value={filters.endpoint} onChange={setF('endpoint')} dir="ltr" autoCapitalize="none" />
          <Input id="el-version" label={T.filterVersion} value={filters.appVersion} onChange={setF('appVersion')} dir="ltr" autoCapitalize="none" />
          <Input id="el-from" label={T.filterFrom} type="date" value={filters.dateFrom} onChange={setF('dateFrom')} />
          <Input id="el-to" label={T.filterTo} type="date" value={filters.dateTo} onChange={setF('dateTo')} error={dateMsg || undefined} />
        </div>
        {filtersActive ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>{T.clearFilters}</Button>
        ) : null}

        {list.error ? <ErrorState message={list.error} onRetry={() => load()} /> : null}
        {list.loading && !list.error ? <p className={styles.status} role="status">{T.loading}</p> : null}
        {!list.loading && !list.error && list.rows.length === 0 ? <p className={styles.status}>{T.empty}</p> : null}

        <ul className={styles.list}>
          {list.rows.map((ev) => (
            <li key={ev.ref}>
              <button type="button" className={styles.item} onClick={() => { setLookup({ state: 'found', event: ev, message: '' }); setRefMsg(''); window.scrollTo?.({ top: 0, behavior: 'smooth' }); }}>
                <span className={styles.itemTop}>
                  <StatusChip size="sm" variant={statusTone(ev.status)} label={statusText(ev.status)} />
                  <span className={styles.muted} dir="ltr">{formatKhartoum24(ev.created_at)}</span>
                </span>
                <bdi className={styles.itemPath} dir="ltr">{ev.method} {ev.path}</bdi>
                <span className={styles.muted}>{platformLabel(ev.platform)}</span>
              </button>
            </li>
          ))}
        </ul>

        {list.more && !list.error ? (
          <Button variant="outline" onClick={() => load(list.cursor)} disabled={list.loadingMore}>
            {list.loadingMore ? T.moreLoading : T.more}
          </Button>
        ) : null}
      </section>
    </Page>
  );
}
