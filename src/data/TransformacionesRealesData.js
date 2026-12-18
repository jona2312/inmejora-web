import { AMBIENTES, img } from './ambientes.js';

// Pares antes/después de "Visualizá el cambio": siempre el mismo ambiente.
export const transformacionesData = AMBIENTES.map((a) => ({
  id: a.id,
  roomType: a.roomType || a.category,
  description: a.description,
  beforeImage: img(a.before),
  afterImage: img(a.after),
}));

export default transformacionesData;
