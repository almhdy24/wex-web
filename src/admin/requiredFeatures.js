// API feature keys this admin build needs (wex-api VersionController::FEATURES) -> what stops working without each.
// Plain data: read by the app (capabilities.js) and by vite.config.js for /admin/version.json.
export const REQUIRED_FEATURES = {
  version: 'فحص توافق الإصدار',
  spec_os_editions: 'إصدارات Windows وأسماء كروت الشاشة المدمجة',
  spec_option_add: 'حفظ الخيارات الجديدة في القائمة المشتركة',
};
