import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const output = fileURLToPath(new URL('../release/', import.meta.url));
const archive = 'cohort-desk.zip';

// Only package static assets. Keep credentials and checkout metadata out of releases.
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => relative(dist, join(entry.parentPath, entry.name)))
  .filter(file => !/(^|\/)\./.test(file) && /\.(html|css|js|svg|webp|png|ico|woff2|csv|json)$/i.test(file))
  .sort();

if (!files.includes('index.html')) throw new Error('Missing offline entry point');
mkdirSync(output, { recursive: true });
const staging = mkdtempSync(join(output, 'build-'));
try {
  const path = join(staging, archive);
  execFileSync('zip', ['-qX', path, ...files], { cwd: dist });
  execFileSync('unzip', ['-tq', path]);
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
  writeFileSync(path + '.sha256', digest + '  ' + archive + '\n');
  renameSync(path, join(output, archive));
  renameSync(path + '.sha256', join(output, archive + '.sha256'));
  console.log('Packaged ' + files.length + ' files in release/' + archive + ' (SHA-256 ' + digest + ')');
} finally {
  rmSync(staging, { recursive: true, force: true });
}
