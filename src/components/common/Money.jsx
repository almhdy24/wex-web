/**
 * Money (alias MoneyText): the single way to show an amount in SDG ("1,200 ج.س", Latin digits, currency
 * label after the number, one accessible name). The amount is never truncated.
 * The implementation is Price (kept under every name so existing imports keep working).
 */
export { default, default as MoneyText } from './Price.jsx';
