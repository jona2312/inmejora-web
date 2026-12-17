// Escenas del héroe (antes / después). Para sumar una escena nueva: agregar las
// imágenes en public/hero/ (jpg y webp) y una entrada acá.
// El héroe recorre todas las escenas en bucle; la rotación semanal o mensual
// define cuál se muestra primero.
// Regla de marca: el "después" es siempre una visualización generada con IA.

export const HERO_ROTATION = 'weekly'; // 'weekly' | 'monthly' | 'fixed'

export const HERO_SCENES = [
  {
    id: 'living-cocina',
    before: '/hero/living-cocina-antes',
    after: '/hero/living-cocina-despues',
    altBefore: 'Living y cocina de una casa vivida, con muebles y terminaciones de otra época',
    altAfter: 'El mismo living y cocina reformados, luminosos y decorados',
    // Punto focal del recorte (object-position) en pantallas angostas y anchas.
    focusMobile: '50% 50%',
    focusDesktop: '50% 60%',
  },
  {
    id: 'bano',
    before: '/hero/bano-antes',
    after: '/hero/bano-despues',
    altBefore: 'Baño en uso con azulejos y muebles de otra época',
    altAfter: 'El mismo baño reformado, con vanitory de madera y ducha con mampara',
    focusMobile: '60% 50%',
    focusDesktop: '50% 45%',
  },
  {
    id: 'patio-parrilla',
    before: '/hero/patio-parrilla-antes',
    after: '/hero/patio-parrilla-despues',
    altBefore: 'Patio de una casa de familia, sencillo y algo desgastado',
    altAfter: 'El mismo patio renovado, con pérgola, parrilla y paredes pintadas',
    focusMobile: '55% 50%',
    focusDesktop: '50% 50%',
  },
  {
    id: 'dormitorio-color',
    before: '/hero/dormitorio-color-antes',
    after: '/hero/dormitorio-color-despues',
    altBefore: 'Dormitorio con pintura apagada y muebles antiguos',
    altAfter: 'El mismo dormitorio pintado y decorado, con pared de color',
    focusMobile: '50% 50%',
    focusDesktop: '50% 55%',
  },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function heroPeriodIndex(date = new Date(), rotation = HERO_ROTATION) {
  if (rotation === 'monthly') return date.getUTCFullYear() * 12 + date.getUTCMonth();
  if (rotation === 'weekly') return Math.floor(date.getTime() / WEEK_MS);
  return 0;
}

// Escena vigente. Una escena puede fijarse por fecha con `from` / `to` (ISO);
// si alguna está vigente por fecha, tiene prioridad sobre la rotación.
export function pickHeroScene(date = new Date(), scenes = HERO_SCENES, rotation = HERO_ROTATION) {
  if (!scenes.length) return null;
  const t = date.getTime();
  const pinned = scenes.find(
    (s) => (s.from || s.to) && (!s.from || t >= Date.parse(s.from)) && (!s.to || t <= Date.parse(s.to)),
  );
  if (pinned) return pinned;
  const pool = scenes.filter((s) => !s.from && !s.to);
  const list = pool.length ? pool : scenes;
  return list[heroPeriodIndex(date, rotation) % list.length];
}

// Orden en que el héroe recorre las escenas: todas, empezando por la vigente.
export function heroSceneOrder(date = new Date(), scenes = HERO_SCENES, rotation = HERO_ROTATION) {
  const first = pickHeroScene(date, scenes, rotation);
  if (!first) return [];
  const i = scenes.indexOf(first);
  return [...scenes.slice(i), ...scenes.slice(0, i)];
}
