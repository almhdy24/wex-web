import React from 'react';
import { useRouteError, isRouteErrorResponse } from 'react-router-dom';
import { ServerCrash, RotateCcw } from 'lucide-react';
import Button from '../../components/common/Button';
import NotFoundPage from './NotFoundPage';
import ErrorScreen from './ErrorScreen';

/**
 * Router errorElement. 404 responses render the 404 page; everything else is the 500 page with the
 * API request id (when the failure came from the API) so the customer can send it to the shop.
 */
export default function RouteErrorPage({ homePath = '/' }) {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage homePath={homePath} />;
  }

  const requestId = typeof error?.requestId === 'string' && error.requestId ? error.requestId : null;

  return (
    <ErrorScreen
      icon={ServerCrash}
      code="500"
      title="حدث خطأ غير متوقع"
      message="تعذر عرض هذه الصفحة. أعد المحاولة، وإن تكرر الخطأ أرسل رقم المرجع إلى المحل."
      requestId={requestId}
      action={<Button variant="primary" icon={RotateCcw} onClick={() => window.location.reload()}>إعادة المحاولة</Button>}
    />
  );
}
