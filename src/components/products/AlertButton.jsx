import React, { useContext, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import Button from '../common/Button';
import Sheet from '../common/Sheet';
import { AuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { alertsApi } from '../../api/catalog';
import { describeApiError } from '../../api/errorMapper';
import { t as copy } from '../../utils/strings';
import styles from './AlertButton.module.css';

/**
 * Back-in-stock (out of stock) or price-drop (target price, optional) notification request, POST /alerts.
 * Signed-out shoppers are sent to sign in and come back. The server keeps one alert per product and type, so
 * pressing it twice is safe; the result is announced with a toast.
 *
 * @param {object} props
 * @param {{id: number, name: string}} props.product
 * @param {'back_in_stock'|'price_drop'} props.type
 * @param {string} [props.className]
 */
export default function AlertButton({ product, type, className = '' }) {
  const isAuthenticated = Boolean(useContext(AuthContext)?.isAuthenticated);
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [target, setTarget] = useState('');
  const [targetError, setTargetError] = useState('');

  const isStock = type === 'back_in_stock';
  const label = isStock ? 'أبلغني عند توفره' : copy('product.alert');

  const send = async (targetPrice) => {
    setBusy(true);
    try {
      await alertsApi.create({ productId: product.id, type, targetPrice });
      setDone(true);
      setSheet(false);
      toast.success(isStock ? 'سنرسل إشعارًا عند توفر الجهاز.' : copy('product.alert.on'));
    } catch (err) {
      const info = describeApiError(err);
      if (info.status === 401) {
        navigate('/login', { state: { from: location } });
      } else if (info.fields?.target_price) {
        setTargetError(String(info.fields.target_price));
      } else {
        toast.apiError(err, 'تعذر تفعيل الإشعار. أعد المحاولة بعد قليل.');
      }
    } finally {
      setBusy(false);
    }
  };

  const onPress = () => {
    if (!isAuthenticated) {
      toast.info('سجّل الدخول لتفعيل الإشعار.');
      navigate('/login', { state: { from: location } });
      return;
    }
    if (isStock) send(undefined);
    else setSheet(true);
  };

  const submitTarget = () => {
    const raw = target.trim();
    if (raw && !/^\d+$/.test(raw)) {
      setTargetError('أدخل رقمًا صحيحًا بالج.س.');
      return;
    }
    setTargetError('');
    send(raw ? Number(raw) : undefined);
  };

  return (
    <>
      <Button variant="secondary" icon={Bell} onClick={onPress} disabled={busy || done} className={className}>
        {done ? 'الإشعار مفعّل' : label}
      </Button>
      <Sheet isOpen={sheet} onClose={() => setSheet(false)} title={label}>
        <div className={styles.body}>
          <p className={styles.text}>اكتب السعر الذي تريد أن نُبلغك عنده. اتركه فارغًا لنُبلغك عند أي انخفاض.</p>
          <label className={styles.field} htmlFor="alert-target">
            <span className={styles.label}>السعر المطلوب (ج.س)</span>
            <input id="alert-target" className={styles.input} inputMode="numeric" dir="ltr" autoComplete="off" value={target}
              aria-invalid={Boolean(targetError)} aria-describedby={targetError ? 'alert-target-err' : undefined}
              onChange={(e) => setTarget(e.target.value)} />
          </label>
          {targetError ? <p id="alert-target-err" className={styles.error} role="alert">{targetError}</p> : null}
          <Button variant="primary" size="lg" onClick={submitTarget} disabled={busy}>{busy ? 'جارٍ الإرسال…' : 'تفعيل الإشعار'}</Button>
        </div>
      </Sheet>
    </>
  );
}
