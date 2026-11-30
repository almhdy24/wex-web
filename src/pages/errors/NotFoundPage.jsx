import React from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorScreen from './ErrorScreen';

/** 404: one action, back to a page that exists. */
export default function NotFoundPage({ homePath = '/' }) {
  const navigate = useNavigate();
  return (
    <ErrorScreen
      icon={SearchX}
      code="404"
      title="الصفحة غير موجودة"
      message="قد يكون الرابط غير صحيح أو نُقلت الصفحة. ارجع إلى الرئيسية وتابع التصفح."
      action={<Button variant="primary" onClick={() => navigate(homePath)}>العودة إلى الرئيسية</Button>}
    />
  );
}
