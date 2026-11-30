import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api/admin';
import Page from '../../components/common/Page';
import MediaBrowser from '../../features/media/MediaBrowser';
import StorageMeter from '../../features/hosting/StorageMeter';
import hosting from '../../features/hosting/hosting.module.css';
import media from '../../features/media/media.module.css';
import styles from './AdminCommon.module.css';

/** 'المكتبة': every image the shop uses, with usage, storage meter and clean-up of unused files. */
export default function AdminMediaPage() {
  const [disk, setDisk] = useState(null);

  useEffect(() => {
    let ok = true;
    // Disk figures are admin-only; staff simply do not get the meter.
    adminApi.getHostingStatus().then((r) => { if (ok) setDisk(r?.data?.disk || null); }).catch(() => {});
    return () => { ok = false; };
  }, []);

  return (
    <Page className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleInfo}>
          <h1 className={styles.title}>المكتبة</h1>
          <p className={styles.subtitle}>كل صور المتجر في مكان واحد. اختر الصور من هنا عند تعديل الأجهزة والشرائح والعروض.</p>
        </div>
      </div>
      {disk ? (
        <div className={hosting.card}>
          <div className={hosting.body}>
            <StorageMeter label="مساحة التخزين" usedText={`${disk.used_mb} م.ب`} limitText={`${disk.budget_mb} م.ب`} percent={disk.percent} state={disk.state} />
          </div>
        </div>
      ) : null}
      <div className={media.root}>
        <MediaBrowser mode="manage" />
      </div>
    </Page>
  );
}
