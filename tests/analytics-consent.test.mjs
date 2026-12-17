import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CONSENT_KEY, hasAnalyticsConsent, readConsent, saveConsent } from '../src/lib/analyticsConsent.js';

const store = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('sin elección no hay consentimiento de analítica', () => {
  assert.equal(hasAnalyticsConsent(store()), false);
});

test('"Solo esenciales" no habilita analítica; "Aceptar todo" sí', () => {
  const s = store();
  saveConsent('essential', s);
  assert.equal(readConsent(s), 'essential');
  assert.equal(hasAnalyticsConsent(s), false);
  saveConsent('all', s);
  assert.equal(hasAnalyticsConsent(s), true);
  assert.equal(CONSENT_KEY, 'inmejora_cookie_consent');
});

test('si el almacenamiento falla se trata como no aceptado', () => {
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(hasAnalyticsConsent(broken), false);
  assert.doesNotThrow(() => saveConsent('all', broken));
});

test('index.html no carga Google Analytics ni Clarity por su cuenta', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.doesNotMatch(html, /<script[^>]*googletagmanager/i);
  assert.doesNotMatch(html, /clarity\.ms/i);
  assert.doesNotMatch(html, /gtag\(/);
});

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test('solo analyticsConsent.js conoce las direcciones de analítica', () => {
  const hits = walk('src').filter((p) => /\.(jsx?|html)$/.test(p) && /googletagmanager\.com|clarity\.ms/.test(readFileSync(p, 'utf8')));
  assert.deepEqual(hits, [join('src', 'lib', 'analyticsConsent.js')]);
});

test('textos retirados no vuelven a aparecer en el sitio', () => {
  const files = walk('src').filter((p) => /\.(jsx?)$/.test(p));
  const all = files.map((p) => readFileSync(p, 'utf8')).join('\n');
  assert.doesNotMatch(all, /asistente IA está en preparación/i);
  assert.doesNotMatch(all, /Más de 200 proyectos realizados/i);
  assert.doesNotMatch(all, /Marcela R\./);
});
