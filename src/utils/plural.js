import { PLURAL_NOUNS } from '../strings.g.js';

/**
 * Counted Arabic noun: plural('جهاز', 0) 'لا أجهزة' | 1 'جهاز واحد' | 2 'جهازان' | 3 '3 أجهزة' |
 * 12 '12 جهازًا' | 100 '100 جهاز'. Twin of tools/plural_ar.py; both are checked against
 * docs/copy/plural_table.json. Unknown nouns throw (a typo must not reach the screen).
 */
export function plural(noun, count) {
  const f = PLURAL_NOUNS[noun];
  if (!f) throw new Error(`plural: unknown noun ${noun}`);
  const n = Math.abs(Math.trunc(Number(count) || 0));
  if (n === 0) return f.zero;
  if (n === 1) return f.one;
  if (n === 2) return f.two;
  const m = n % 100;
  if (m >= 3 && m <= 10) return `${n} ${f.few}`;
  if (m >= 11 && m <= 99) return `${n} ${f.many}`;
  return `${n} ${f.base}`;
}

export default plural;
