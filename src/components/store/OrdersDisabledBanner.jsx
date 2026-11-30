import { ar } from '../../content/ar';
import AppBanner from '../common/AppBanner';

/** Orders paused: one AppBanner; the admin message wins over the default sentence. */
export default function OrdersDisabledBanner({ message }) {
  return (
    <AppBanner kind="warning" role="alert" title={ar.ordersDisabled.bannerTitle}>
      {message || ar.ordersDisabled.defaultMessage}
    </AppBanner>
  );
}
