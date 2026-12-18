import { AMBIENTES, img } from './ambientes.js';

// Tarjetas de "Ideas de reforma" de la portada: la imagen es el "después" del ambiente.
export const featuredProjects = AMBIENTES.map((a) => ({
  id: a.id,
  category: a.category,
  image: img(a.after),
  beforeImage: img(a.before),
  description: a.description,
  style: a.style,
}));

export const transformationsData = AMBIENTES.map((a) => ({
  id: a.id,
  category: a.category,
  beforeImage: img(a.before),
  afterImage: img(a.after),
  description: a.description,
}));
