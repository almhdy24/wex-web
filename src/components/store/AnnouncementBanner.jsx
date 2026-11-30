import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { ar } from '../../content/ar';
import AppBanner from '../common/AppBanner';
import styles from './AnnouncementBanner.module.css';

const STORAGE_KEY = 'wex_dismissed_announcement_banners';

function getDismissedIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveDismissedId(id) {
  try {
    const current = getDismissedIds();
    if (!current.includes(id)) {
      current.push(id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    }
  } catch {
    // storage unavailable
  }
}

export default function AnnouncementBanner({ announcements: propAnnouncements }) {
  const [items, setItems] = useState(propAnnouncements || []);
  const [dismissed, setDismissed] = useState(getDismissedIds());
  const [exitingIds, setExitingIds] = useState(new Set());

  useEffect(() => {
    if (propAnnouncements) {
      setItems(propAnnouncements);
      return;
    }

    let isMounted = true;
    api.get('/announcements')
      .then((res) => {
        if (isMounted && Array.isArray(res?.data)) {
          setItems(res.data);
        }
      })
      .catch(() => {
        // Fallback gracefully on network / missing route
      });

    return () => {
      isMounted = false;
    };
  }, [propAnnouncements]);

  const activeBanners = items.filter(
    (item) => item.placement === 'banner' && !dismissed.includes(item.id)
  );

  if (activeBanners.length === 0) {
    return null;
  }

  const handleDismiss = (id) => {
    setExitingIds((prev) => new Set([...prev, id]));
    setTimeout(() => {
      saveDismissedId(id);
      setDismissed((prev) => [...prev, id]);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 280);
  };

  return (
    <div className={styles.container} role="region" aria-label={ar.announcements.title}>
      {activeBanners.map((banner) => (
        <AppBanner
          key={banner.id}
          kind={['info', 'warning', 'critical', 'success'].includes(banner.kind) ? banner.kind : 'info'}
          title={banner.title}
          link={banner.link_url ? { url: banner.link_url, label: banner.link_label || ar.announcements.readMore } : undefined}
          onDismiss={banner.is_dismissible ? () => handleDismiss(banner.id) : undefined}
          dismissLabel={ar.announcements.dismiss}
          leaving={exitingIds.has(banner.id)}
        >
          {banner.body}
        </AppBanner>
      ))}
    </div>
  );
}
