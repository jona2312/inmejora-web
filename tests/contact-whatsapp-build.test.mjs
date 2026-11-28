import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const vite = path.join(root, 'node_modules/vite/bin/vite.js');
const BUSINESS = '5491139066429';
const PERSONAL = '5491158300611';

function bundleOf(dir) {
  const assets = path.join(dir, 'assets');
  if (!existsSync(assets)) return '';
  return readdirSync(assets)
    .filter((f) => f.endsWith('.js') || f.endsWith('.html') || f.endsWith('.css'))
    .map((f) => readFileSync(path.join(assets, f), 'utf8'))
    .join('\n')
    + (existsSync(path.join(dir, 'index.html')) ? readFileSync(path.join(dir, 'index.html'), 'utf8') : '');
}

test('production build embeds 6429 and excludes the personal number', (t) => {
  if (!existsSync(vite)) {
    t.skip('vite is not installed; source tests still cover the destination');
    return;
  }
  const out = mkdtempSync(path.join(tmpdir(), 'inmejora-wa-'));
  const env = { ...process.env, VITE_COMMERCIAL_WHATSAPP: BUSINESS };
  const result = spawnSync(process.execPath, [vite, 'build', '--mode', 'production', '--outDir', out, '--emptyOutDir'], {
    cwd: root,
    env,
    encoding: 'utf8',
    timeout: 180000,
  });
  const log = `${result.stdout}\n${result.stderr}`;
  try {
    assert.equal(result.status, 0, log.slice(-800));
    const bundle = bundleOf(out);
    assert.ok(bundle.includes(BUSINESS), 'business number must appear in the production bundle');
    assert.ok(bundle.includes('wa.me/'), 'wa.me links must be present');
    assert.ok(!bundle.includes(`wa.me/${PERSONAL}`), 'wa.me must not target the personal number');
    assert.ok(!bundle.includes(PERSONAL), 'personal number must not appear in the production bundle');
    assert.ok(!bundle.includes('5830-0611'), 'personal display form must not appear in the production bundle');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
