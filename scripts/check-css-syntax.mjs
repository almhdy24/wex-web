// Fails when any CSS file under src/ or public/ cannot be parsed (unclosed block, missing semicolon).
// The production build stops on these, and unit tests never parse CSS, so this runs in the static checks.
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const root = process.cwd();
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (p.endsWith('.css')) files.push(p);
  }
};
for (const d of ['src', 'public']) if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));

let bad = 0;
for (const f of files) {
  try {
    postcss.parse(fs.readFileSync(f, 'utf8'), { from: f });
  } catch (e) {
    bad++;
    console.error(`CSS syntax error ${path.relative(root, f)}:${e.line}:${e.column} ${e.reason}`);
  }
}
console.log(`[check:css-syntax] parsed ${files.length} files, ${bad} error(s)`);
process.exit(bad ? 1 : 0);
