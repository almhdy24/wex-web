import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../../..');
/** CONTRACT_DIR overrides the sibling wex-api folder (used to prove the tests fail on a changed schema). */
export const CONTRACT_DIR = process.env.CONTRACT_DIR || resolve(ROOT, '../wex-api/docs/contracts');
export const HAVE_CONTRACTS = existsSync(CONTRACT_DIR);
export const SKIP_NOTE = `API contracts not found at ${CONTRACT_DIR} (sibling repo wex-api missing): contract tests skipped`;

export function loadContract(name) {
  return JSON.parse(readFileSync(resolve(CONTRACT_DIR, `${name}.json`), 'utf8'));
}

/** Property names of a definition (or of the root when `def` is omitted). */
export function schemaFields(schema, def) {
  const node = def ? schema.definitions[def] : schema;
  return Object.keys(node.properties || {});
}

export const readSrc = (p) => readFileSync(resolve(ROOT, p), 'utf8');

/** Field names a source reads through `obj.field`, `obj?.field` or `const { a, b: c } = obj`. */
export function readsOf(files, objs) {
  const found = new Set();
  for (const f of files) {
    const txt = readSrc(f);
    for (const o of objs) {
      for (const m of txt.matchAll(new RegExp(`\\b${o}\\??\\.([a-z_][a-z0-9_]*)`, 'gi'))) found.add(m[1]);
      for (const m of txt.matchAll(new RegExp(`const\\s*\\{([^}]*)\\}\\s*=\\s*${o}\\b`, 'g'))) {
        m[1].split(',').forEach((part) => {
          const key = part.split(':')[0].trim().split('=')[0].trim();
          if (/^[a-z_][a-z0-9_]*$/i.test(key)) found.add(key);
        });
      }
    }
  }
  return found;
}

/** True when the bare word appears in any of the files. */
export function mentions(files, word) {
  const re = new RegExp(`\\b${word}\\b`);
  // CSS-module class names (styles.icon) are not API reads.
  return files.some((f) => re.test(readSrc(f).replace(/\bstyles\.\w+/g, '')));
}

/**
 * The contract check. Returns the problems (empty = fine):
 * strict mode: see above. - unhandled: a schema field that no source mentions and that is not in `allowUnread` (with a reason)
 * - notInSchema: a field the web reads (readsOf) that the schema does not have and that is not in `allowNotInSchema`
 * - staleAllow: an allowlist entry that is no longer needed (keeps the lists honest)
 */
export function checkContract({ fields, scanFiles, readFiles, objs, allowUnread = {}, allowNotInSchema = {}, strict = false }) {
  const reads = [...readsOf(readFiles, objs)];
  // strict: generic names (id, type, code ...) count as read only through obj.field access, not as bare words.
  const unread = fields.filter((f) => (strict ? !reads.includes(f) : !mentions(scanFiles, f)));
  const unhandled = unread.filter((f) => !allowUnread[f]);
  const notInSchema = reads.filter((f) => !fields.includes(f) && !allowNotInSchema[f]);
  const staleAllow = [
    ...Object.keys(allowUnread).filter((f) => !unread.includes(f)).map((f) => `allowUnread:${f}`),
    ...Object.keys(allowNotInSchema).filter((f) => !reads.includes(f) || fields.includes(f)).map((f) => `allowNotInSchema:${f}`),
  ];
  return { unhandled, notInSchema, staleAllow, reads };
}
