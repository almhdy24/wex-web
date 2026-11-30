import React from 'react';
import { WifiOff, RotateCcw } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorScreen from './ErrorScreen';

/** Offline: one action, try again. */
export default function OfflinePage() {
  return (
    <ErrorScreen
      icon={WifiOff}
      title="لا يوجد اتصال بالإنترنت"
      message="تحقق من الاتصال ثم أعد المحاولة. تظهر الأسعار والطلبات المحدّثة عند عودة الاتصال."
      action={<Button variant="primary" icon={RotateCcw} onClick={() => window.location.reload()}>إعادة المحاولة</Button>}
    />
  );
}
