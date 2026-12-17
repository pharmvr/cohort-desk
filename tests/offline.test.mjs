import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, createContext, runInContext } from 'node:vm';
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

test('the comparison reveals the projection continuously while retaining both actual counts', () => {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) {
        const attributes = new Map();
        elements.set(id, {
          dataset: {}, attributes, style: new Map(), querySelectorAll: () => [],
          setAttribute: (name, value) => attributes.set(name, value),
          replaceChildren() {}
        });
        elements.get(id).style.setProperty = Map.prototype.set;
      }
      return elements.get(id);
    }
  };
  class IntersectionObserver {
    disconnect() {}
  }
  const context = createContext({ document, IntersectionObserver, localStorage: { getItem: () => null } });
  for (const file of ['engine.js', 'workbench.js']) {
    runInContext(readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8'), context);
  }
  const preview = document.getElementById('mapping-preview');
  preview.dataset.state = 'current';
  for (const [position, count, mode] of [[40, '8 → 19', 'compare'], [75, '8 → 19', 'compare'],
    [100, 19, 'proposed'], [0, 8, 'current']]) {
    context.compareMapping(position, 8, 19);
    assert.equal(preview.style.get('--reveal'), position + '%');
    assert.equal(preview.dataset.state, mode);
    assert.equal(document.getElementById('case-count').textContent, count);
  }
  assert.equal(document.getElementById('mapping-slider').attributes.get('aria-valuetext'),
    'Original codes, 8 potential matches');
});
