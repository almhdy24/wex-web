import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Server } from 'lucide-react';
import { adminApi } from '../../api/admin';
import { describeApiError } from '../../api/errorMapper';
import { useToast } from '../../context/ToastContext';
import { formatBytes } from '../media/mediaLogic';
import StorageMeter from './StorageMeter';
import {
  cronAgeSeconds, cronAgeText, cronIsStale, queueRows, quotaState, ratioPercent,
} from './hostingLogic';
import styles from './hosting.module.css';

/** 'حالة الاستضافة'. One GET per open and on the refresh button; no polling (docs/HOSTING-LIMITS.md). */
export default function HostingCard() {
  const { apiError } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getHostingStatus();
      setData(res?.data || null);
    } catch (e) {
      const d = describeApiError(e, 'تعذر تحميل حالة الاستضافة');
      setError(d.message);
      if (d.showReference) apiError(e, 'تعذر تحميل حالة الاستضافة');
    } finally {
      setLoading(false);
    }
  }, [apiError]);

  useEffect(() => { load(); }, [load]);

  const disk = data?.disk;
  const email = data?.email;
  const cron = data?.cron;
  const media = data?.media;
  const stale = data ? cronIsStale(cron) : false;
  const age = cron ? cronAgeSeconds(cron.last_tick_at) : null;
  const mailDay = email ? ratioPercent(email.today?.sent, email.today?.limit) : 0;
  const mailHour = email ? ratioPercent(email.hour?.sent, email.hour?.limit) : 0;

  return (
    <section className={styles.card} id="settings-hosting" aria-labelledby="hosting-title" aria-busy={loading}>
      <div className={styles.head}>
        <div className={styles.titleWrap}>
          <Server size={18} color="var(--color-primary)" aria-hidden="true" />
          <h2 className={styles.title} id="hosting-title">حالة الاستضافة</h2>
        </div>
        <button type="button" className={styles.btn} onClick={load} disabled={loading}>
          <RefreshCw size={16} aria-hidden="true" />
          <span>{loading ? 'جارٍ التحديث' : 'تحديث'}</span>
        </button>
      </div>
      <div className={styles.body}>
        {error ? <p className={`${styles.alert} ${styles.alertBlocked}`} role="alert">{error}</p> : null}
        {!data && loading ? <p className={styles.note}>جارٍ تحميل الحالة</p> : null}
        {data ? (
          <>
            {disk ? (
              <StorageMeter label="مساحة التخزين" usedText={`${disk.used_mb} م.ب`} limitText={`${disk.budget_mb} م.ب`} percent={disk.percent} state={disk.state} />
            ) : null}
            {disk ? <p className={styles.note}>الصور {disk.uploads_mb} م.ب والسجلات والملفات المؤقتة {disk.writable_mb} م.ب. تُقاس المساحة دورياً وقد تتأخر عن آخر رفع.</p> : null}

            {email ? (
              <div className={styles.sec}>
                <h3 className={styles.secTitle}>البريد الإلكتروني</h3>
                <StorageMeter label="اليوم" usedText={String(email.today?.sent ?? 0)} limitText={String(email.today?.limit ?? '')} percent={mailDay} state={quotaState(email.today?.sent, email.today?.limit)} showMessage={false} />
                <StorageMeter label="هذه الساعة" usedText={String(email.hour?.sent ?? 0)} limitText={String(email.hour?.limit ?? '')} percent={mailHour} state={quotaState(email.hour?.sent, email.hour?.limit)} showMessage={false} />
              </div>
            ) : null}

            <div className={styles.sec}>
              <h3 className={styles.secTitle}>المهام الدورية</h3>
              {stale ? (
                <p className={`${styles.alert} ${styles.alertWarning}`} role="status">
                  المهام الدورية متوقفة أو متأخرة. لن تُرسل رسائل الانتظار ولن تُنظف السجلات حتى يعمل المنبه الخارجي مرة أخرى.
                </p>
              ) : null}
              <dl className={styles.dl}>
                <dt>آخر تشغيل</dt><dd>{cronAgeText(age)}</dd>
                <dt>مدة آخر تشغيل</dt><dd className={styles.num}>{cron?.last_duration_s != null ? `${cron.last_duration_s} ث من ${cron.budget_s} ث` : 'غير متاحة'}</dd>
              </dl>
            </div>

            <div className={styles.sec}>
              <h3 className={styles.secTitle}>الطوابير</h3>
              <dl className={styles.dl}>
                {queueRows(data.queues).map((r) => (<React.Fragment key={r.key}><dt>{r.label}</dt><dd className={styles.num}>{r.value}</dd></React.Fragment>))}
              </dl>
            </div>

            {media ? (
              <div className={styles.sec}>
                <h3 className={styles.secTitle}>المكتبة</h3>
                <dl className={styles.dl}>
                  <dt>الصور</dt><dd className={styles.num}>{media.count} ({formatBytes(media.bytes)})</dd>
                  {media.trash ? (<><dt>المحذوفات</dt><dd className={styles.num}>{media.trash.count} ({formatBytes(media.trash.bytes)})</dd></>) : null}
                </dl>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
