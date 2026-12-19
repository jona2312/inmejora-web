import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { AMBIENTES, img } from '../src/data/ambientes.js';
import { featuredProjects } from '../src/data/projectsData.js';
import { transformacionesData } from '../src/data/TransformacionesRealesData.js';

test('los seis ambientes de la portada tienen imágenes propias que existen', () => {
  assert.equal(AMBIENTES.length, 6);
  for (const a of AMBIENTES) {
    for (const base of [a.before, a.after]) assert.ok(existsSync(`public${img(base)}`), img(base));
  }
});

test('cada par antes/después es del mismo ambiente', () => {
  for (const a of AMBIENTES) {
    assert.match(a.before, /-antes$/);
    assert.equal(a.after, a.before.replace(/-antes$/, '-despues'), a.slug);
  }
  assert.equal(new Set(AMBIENTES.map((a) => a.before)).size, AMBIENTES.length);
});

test('tarjetas y pares salen de la misma fuente, sin fotos de archivo ni datos inventados', () => {
  assert.deepEqual(featuredProjects.map((p) => p.category), ['Cocina', 'Baño', 'Living', 'Comedor', 'Habitación', 'Espacios Verdes']);
  assert.equal(transformacionesData.at(-1).roomType, 'Jardín');
  assert.match(transformacionesData.at(-1).beforeImage, /jardin-antes/);
  assert.match(transformacionesData.at(-1).afterImage, /jardin-despues/);
  for (const p of featuredProjects) assert.equal(p.stats, undefined);
  for (const f of ['ambientes.js', 'projectsData.js', 'TransformacionesRealesData.js']) {
    assert.doesNotMatch(readFileSync(`src/data/${f}`, 'utf8'), /unsplash/i, f);
  }
});

test('ninguna carpeta de public/ pisa una ruta de la aplicación', async () => {
  const { readdirSync, statSync } = await import('node:fs');
  const app = readFileSync('src/App.jsx', 'utf8');
  const routes = new Set([...app.matchAll(/path="\/([a-z0-9-]+)/gi)].map((m) => m[1].toLowerCase()));
  const dirs = readdirSync('public').filter((d) => statSync(`public/${d}`).isDirectory());
  for (const d of dirs) assert.ok(!routes.has(d.toLowerCase()), `public/${d} choca con la ruta /${d}`);
});

test('/proyectos y /nosotros no afirman obras ni cifras sin respaldo', async () => {
  const { proyectosData } = await import('../src/data/proyectosData.js');
  assert.equal(proyectosData.length, 6);
  for (const p of proyectosData) {
    assert.ok(p.title && existsSync(`public${p.beforeImage}`) && existsSync(`public${p.afterImage}`), p.title);
    assert.equal(p.afterImage, p.beforeImage.replace('-antes', '-despues'));
  }
  const page = readFileSync('src/pages/ProjectosPage.jsx', 'utf8');
  assert.doesNotMatch(page, /Realizados|transformaciones reales/i);
  const nos = readFileSync('src/pages/NosotrosPage.jsx', 'utf8');
  assert.doesNotMatch(nos, /200\+|10\+|98%|15\+|más de \d+|garant[ií]a|matriculad|certificad/i);
  for (const f of ['src/components/AIAssistantModal.jsx', 'src/components/AsistenteIA.jsx', 'src/pages/LandingPage.jsx']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /Hablar con Jona/, f);
  }
});
