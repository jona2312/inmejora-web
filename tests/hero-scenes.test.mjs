import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { HERO_SCENES, pickHeroScene, heroPeriodIndex, heroSceneOrder } from '../src/data/heroScenes.js';

const s = (id, extra = {}) => ({ id, before: 'b', after: 'a', ...extra });

test('hay al menos una escena y sus imágenes existen en public/', () => {
  assert.ok(HERO_SCENES.length >= 1);
  for (const sc of HERO_SCENES) {
    for (const base of [sc.before, sc.after]) {
      for (const ext of ['.jpg', '.webp']) assert.ok(existsSync(`public${base}${ext}`), `${base}${ext}`);
    }
    assert.ok(sc.altBefore && sc.altAfter);
  }
});

test('con una sola escena siempre devuelve esa', () => {
  assert.equal(pickHeroScene(new Date('2027-03-01T00:00:00Z'), [s('a')]).id, 'a');
});

test('rotación semanal: cambia de una semana a la otra y es estable dentro de la semana', () => {
  const scenes = [s('a'), s('b'), s('c')];
  const d1 = new Date('2027-01-04T12:00:00Z');
  const sameWeek = new Date(d1.getTime() + 24 * 3600 * 1000);
  const nextWeek = new Date(d1.getTime() + 7 * 24 * 3600 * 1000);
  assert.equal(heroPeriodIndex(nextWeek, 'weekly') - heroPeriodIndex(d1, 'weekly'), 1);
  assert.equal(pickHeroScene(d1, scenes, 'weekly').id, pickHeroScene(sameWeek, scenes, 'weekly').id);
  assert.notEqual(pickHeroScene(d1, scenes, 'weekly').id, pickHeroScene(nextWeek, scenes, 'weekly').id);
});

test('rotación mensual: cambia al cambiar de mes', () => {
  const scenes = [s('a'), s('b')];
  assert.notEqual(
    pickHeroScene(new Date('2027-01-15T00:00:00Z'), scenes, 'monthly').id,
    pickHeroScene(new Date('2027-02-15T00:00:00Z'), scenes, 'monthly').id,
  );
});

test('una escena fijada por fecha tiene prioridad y queda fuera de la rotación', () => {
  const scenes = [s('a'), s('promo', { from: '2027-05-01T00:00:00Z', to: '2027-05-31T23:59:59Z' })];
  assert.equal(pickHeroScene(new Date('2027-05-10T00:00:00Z'), scenes).id, 'promo');
  assert.equal(pickHeroScene(new Date('2027-06-10T00:00:00Z'), scenes).id, 'a');
});

test('sin escenas devuelve null', () => {
  assert.equal(pickHeroScene(new Date(), []), null);
});

test('el recorrido incluye todas las escenas una vez y empieza por la vigente', () => {
  const scenes = [s('a'), s('b'), s('c')];
  const d = new Date('2027-01-04T12:00:00Z');
  const order = heroSceneOrder(d, scenes, 'weekly');
  assert.equal(order.length, 3);
  assert.equal(order[0].id, pickHeroScene(d, scenes, 'weekly').id);
  assert.deepEqual([...order.map((x) => x.id)].sort(), ['a', 'b', 'c']);
  assert.deepEqual(heroSceneOrder(d, []), []);
});

test('los identificadores de escena no se repiten', () => {
  assert.equal(new Set(HERO_SCENES.map((x) => x.id)).size, HERO_SCENES.length);
});
