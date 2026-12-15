// Escenas del héroe (antes / después). Para sumar una escena nueva: agregar las
// imágenes en public/hero/ y una entrada acá. La rotación es automática.
// Regla de marca: el "después" es siempre una visualización generada con IA.

export const HERO_ROTATION = 'weekly'; // 'weekly' | 'monthly' | 'fixed'

export const HERO_SCENES = [
  {
    id: 'living-cocina',
    before: '/hero/living-cocina-antes',
    after: '/hero/living-cocina-despues',
    altBefore: 'Living y cocina antiguos, con pintura descascarada y piso gastado',
    altAfter: 'El mismo living y cocina reformados, luminosos y decorados',
    // Punto focal del recorte en pantallas angostas (object-position).
    focusMobile: '50% 50%',
    focusDesktop: '50% 60%',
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
