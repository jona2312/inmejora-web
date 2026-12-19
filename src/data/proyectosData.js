import { AMBIENTES, img } from './ambientes.js';

// Galería de /proyectos: los mismos pares coherentes de la portada.
// Son ideas de reforma (visualizaciones con IA), no obras realizadas.
const TITLES = {
  cocina: 'Cocina renovada sin mover instalaciones',
  bano: 'Baño cálido con mampara y vanitory',
  living: 'Living y cocina integrados',
  comedor: 'Comedor luminoso para todos los días',
  habitacion: 'Dormitorio con pared de acento',
  jardin: 'Jardín con deck y canteros',
};

export const proyectosData = AMBIENTES.map((a) => ({
  id: a.id,
  title: TITLES[a.slug],
  category: a.category,
  description: a.description,
  beforeImage: img(a.before),
  afterImage: img(a.after),
}));
