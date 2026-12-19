import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESPONSE_TIME } from '../src/config/copy.js';

const read = (f) => readFileSync(f, 'utf8');

test('héroe: título nuevo y "Cotizar mi reforma" como único botón (sin WhatsApp hasta cubrir el 6429)', () => {
  const h = read('src/components/Hero.jsx');
  assert.match(h, /Imaginá tu reforma antes de hacerla\./);
  assert.match(h, /text="Cotizar mi reforma"/);
  assert.match(h, /href="\/presupuesto"/);
  assert.doesNotMatch(h, /Probá gratis|href="\/registro"|Mandá una foto|whatsappLinkProps/);
});

test('un único plazo de respuesta en portada, /contacto, /servicios y el chat', () => {
  assert.equal(RESPONSE_TIME, 'Te respondemos en 24 a 72 h desde que tenemos los datos completos');
  const files = ['src/components/Hero.jsx', 'src/pages/LandingPage.jsx', 'src/components/AsistenteIA.jsx',
    'src/components/FAQSection.jsx', 'src/components/TransformacionesReales.jsx', 'src/pages/ContactoPage.jsx',
    'src/pages/ServiciosPage.jsx', 'src/hooks/useChatLogic.js', 'src/components/ProveedoresCTA.jsx'];
  for (const f of files) {
    assert.doesNotMatch(read(f), /en segundos|menos de 72|72 ?hs|3 a 5 días|menos de 24 horas|menos de 5 minutos|24-48 horas|miles de/i, f);
  }
});
