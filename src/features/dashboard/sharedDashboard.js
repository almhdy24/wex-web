import { adminApi } from '../../api/admin';
import { createDashboardCache } from './dashboardCache';

export const dashboardCache = createDashboardCache(() => adminApi.getDashboard());
