import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESPONSE_TIME } from '../src/config/copy.js';

const read = (f) => readFileSync(f, 'utf8');

test('héroe: título nuevo, sin "Probá gratis" y sin cambiar todavía el botón principal', () => {
  const h = read('src/components/Hero.jsx');
  assert.match(h, /Imaginá tu reforma antes de hacerla\./);
  assert.doesNotMatch(h, /Probá gratis|href="\/registro"/);
  assert.match(h, /text="Cotizar mi reforma"/);
  assert.doesNotMatch(h, /Mandá una foto/);
});

test('portada: un solo bloque de proveedores, después de las preguntas frecuentes', () => {
  const l = read('src/pages/LandingPage.jsx');
  assert.doesNotMatch(l, /HeroTextSection/);
  assert.equal(l.match(/<ProveedoresCTA \/>/g).length, 1);
  assert.ok(l.indexOf('<ProveedoresCTA />') > l.indexOf('<FAQSection />'));
});

test('un único plazo de respuesta en las páginas públicas', () => {
  assert.equal(RESPONSE_TIME, 'Te respondemos en 24 a 72 h desde que tenemos los datos completos');
  const files = ['src/pages/LandingPage.jsx', 'src/components/TransformacionesReales.jsx', 'src/components/AsistenteIA.jsx',
    'src/components/FAQSection.jsx', 'src/pages/ContactoPage.jsx', 'src/pages/ServiciosPage.jsx', 'src/components/ProveedoresCTA.jsx'];
  for (const f of files) {
    assert.doesNotMatch(read(f), /en segundos|menos de 72|72 ?hs|3 a 5 días|menos de 24 horas|menos de 5 minutos|acceso inmediato|miles de/i, f);
  }
});
