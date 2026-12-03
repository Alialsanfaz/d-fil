// Collects only the files the site serves into dist/, the folder Cloudflare publishes
import { cpSync, rmSync, mkdirSync } from 'node:fs';

const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const file of ['index.html', 'site-config.js', '_headers', 'assets']) {
  cpSync(file, `${out}/${file}`, { recursive: true });
}
console.log('dist/ ready');
