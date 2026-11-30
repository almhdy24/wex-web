import { STRINGS } from '../strings.g.js';

/**
 * Copy from the shared pipeline (the Arabic strings file under docs/copy): a dotted key, plus params for placeholders.
 * Unknown keys throw so a typo cannot ship as an empty label; unfilled placeholders throw too.
 */
export function t(key, params = {}) {
  const raw = STRINGS[key];
  if (typeof raw !== 'string') throw new Error(`strings: unknown key ${key}`);
  return raw.replace(/\{([A-Za-z_]\w*)\}/g, (_, name) => {
    if (!(name in params)) throw new Error(`strings: ${key} needs {${name}}`);
    return String(params[name]);
  });
}

export default t;
