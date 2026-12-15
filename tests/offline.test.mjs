import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import test from 'node:test';

test('the offline entry point resolves its scripts and styles without a web server', () => {
  const index = new URL('../dist/index.html', import.meta.url);
  const html = readFileSync(index, 'utf8');
  const assets = [...html.matchAll(/<(script|link)\b[^>]*?(?:src|href)=["']([^"']+)["']/gi)];
  assert.ok(assets.some(([, type]) => type === 'script'), 'Missing scripts');
  for (const [, type, path] of assets) {
    if (path.startsWith('data:')) continue;
    assert.doesNotMatch(path, /^(?:\/|\w+:)|\.\.\//, 'Expected a relative asset URL');
    const source = readFileSync(new URL(path, index), 'utf8');
    assert.ok(source.trim().length > 0, path);
    if (type === 'script') new Script(source, { filename: path });
  }
  assert.doesNotMatch(html, /<script\b[^>]*type=["']module["']/i);
});
