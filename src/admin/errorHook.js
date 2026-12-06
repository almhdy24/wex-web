// Registry for the admin error wording (src/admin/adminErrors.js). The API client and the shared mapper consult it,
// so the storefront bundle never contains the admin wording: adminErrors.js registers itself when the admin code
// loads (AdminLayout imports it). Without registration every error uses the storefront mapper.
let impl = null;
export const registerAdminErrors = (v) => { impl = v; };
/** The admin implementation when the admin code is loaded AND the page is an admin screen, else null. */
export const adminErrors = () => (impl && impl.isAdminContext() ? impl : null);
