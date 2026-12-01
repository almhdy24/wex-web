/** Badge text for a count: nothing for 0, the number up to 99, '99+' above. */
export function formatBadgeCount(n, cap = 99) {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v) || v <= 0) return '';
  return v > cap ? `${cap}+` : String(v);
}

/** Pending transfers from GET /admin/dashboard (data.pending_transfers). Missing or invalid is 0. */
export function pendingTransfersOf(dashboardData) {
  const v = Math.floor(Number(dashboardData?.pending_transfers));
  return Number.isFinite(v) && v > 0 ? v : 0;
}
