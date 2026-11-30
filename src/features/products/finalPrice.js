/**
 * Final customer price preview for the admin product form. Twin of the API's PriceService::finalSdg:
 * reference price (AED) x rate, rounded to the NEAREST price_rounding_step (half rounds up).
 * A product loaded from the API carries its stored final_price_sdg; that value wins while the AED price is unchanged.
 */
export function finalPriceSdg(aed, rate, step) {
  const price = Number(aed);
  const r = Number(rate);
  if (!(price > 0) || !(r > 0)) return null;
  const s = Number(step) > 0 ? Math.floor(Number(step)) : 1;
  return Math.floor((price * r) / s + 0.5) * s;
}

/** @param {{aed: string|number, rate: number|null, step: number|null, server?: {aed: number, final: number}|null}} p */
export function customerFinalPrice({ aed, rate, step, server = null }) {
  if (server && Number(aed) === server.aed && server.final > 0) return server.final;
  return finalPriceSdg(aed, rate, step);
}

/** Rounding step from GET /admin/settings (price_rounding_step; rounding_step_sdg is its retired name). */
export function roundingStepFrom(settings) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const v = Number(s.price_rounding_step ?? s.rounding_step_sdg);
  return Number.isFinite(v) && v >= 1 ? Math.floor(v) : null;
}
