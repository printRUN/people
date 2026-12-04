const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const ignoredDirs = new Set(['node_modules', 'shots', '.git', 'dist', 'out']);
const bad = [];
const suspicious = /(\u00c3|\u00c2|\u00e2\u20ac|\u00e7\u203a|\u00e5\u00b0|\u00e6\u00bb|\u00f0\u0178|\ufffd)/;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (ignoredDirs.has(entry.name)) continue;
      walk(path.join(dir, entry.name));
      continue;
    }
    if (!/\.(js|cjs|mjs|css|html|json|md|py|vbs|bat|txt)$/i.test(entry.name)) continue;
    const file = path.join(dir, entry.name);
    const buffer = fs.readFileSync(file);
    const text = buffer.toString('utf8');
    if (text.includes('\ufffd') || suspicious.test(text)) {
      bad.push(path.relative(root, file));
    }
  }
}

walk(root);
if (bad.length) {
  console.error('Encoding problem found in:');
  for (const file of bad) console.error(`  - ${file}`);
  process.exit(1);
}
console.log('encoding check passed');
