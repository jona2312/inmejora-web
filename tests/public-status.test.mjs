import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLANS_PUBLISHED, ASSISTANT_OPEN } from '../src/config/publicStatus.js';

const read = (f) => readFileSync(f, 'utf8');

test('planes y asistente siguen cerrados hasta aprobación', () => {
  assert.equal(PLANS_PUBLISHED, false);
  assert.equal(ASSISTANT_OPEN, false);
});

test('/planes lleva a /precios y /portal/planes no cambia', () => {
  const app = read('src/App.jsx');
  assert.match(app, /path="\/planes" element=\{<Navigate to="\/precios" replace \/>\}/);
  assert.match(app, /path="\/portal\/planes" element=\{<ProtectedRoute><PlansPage \/><\/ProtectedRoute>\}/);
  assert.doesNotMatch(read('src/pages/CheckoutErrorPage.jsx'), /navigate\('\/planes'\)/);
});

test('/asistente-ia no salta al cotizador ni promete respuesta automática', () => {
  const p = read('src/pages/AsistenteIAPage.jsx');
  assert.doesNotMatch(p, /useNavigate|navigate\(/);
  assert.match(p, /En prueba/);
  assert.match(p, /to="\/cotizador"/);
  assert.doesNotMatch(p, /al instante|instantáne|automátic|en segundos|wa\.me|whatsapp/i);
});

test('la página pública de planes no muestra precios ni checkout mientras esté en actualización', () => {
  const p = read('src/pages/PricingPage.jsx');
  assert.match(p, /PLANS_PUBLISHED \? \(/);
  const updating = p.slice(p.indexOf('const PlansUpdating'), p.indexOf('const PricingPage'));
  assert.match(updating, /Planes en/);
  assert.doesNotMatch(updating, /\$|USD|ARS|checkout|Mercado Pago|mes\b/i);
});
