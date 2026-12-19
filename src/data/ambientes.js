// Fuente única de los ambientes que se muestran en la portada.
// Cada par antes/después es el MISMO ambiente (misma cámara y aberturas).
// Son visualizaciones generadas con IA: nunca se presentan como obras realizadas.
// Las rutas van sin extensión; hay .webp y .jpg de cada una en public/.
export const IA_LABEL = 'Visualización generada con IA';

export const AMBIENTES = [
  {
    id: 1,
    slug: 'cocina',
    category: 'Cocina',
    before: '/ambientes/cocina-antes',
    after: '/ambientes/cocina-despues',
    description: 'Muebles y mesada nuevos, revestimiento, campana y luz bajo alacena, sin mover las instalaciones.',
    style: 'Cálido y simple',
  },
  {
    id: 2,
    slug: 'bano',
    category: 'Baño',
    before: '/hero/bano-antes',
    after: '/hero/bano-despues',
    description: 'Revestimientos nuevos, vanitory suspendido, mampara de vidrio y espejo con luz, con los artefactos en su lugar.',
    style: 'Natural',
  },
  {
    id: 3,
    slug: 'living',
    category: 'Living',
    before: '/hero/living-cocina-antes',
    after: '/hero/living-cocina-despues',
    description: 'Living y cocina integrados: piso, pintura, iluminación y muebles a medida para ganar luz y orden.',
    style: 'Contemporáneo',
  },
  {
    id: 4,
    slug: 'comedor',
    category: 'Comedor',
    before: '/ambientes/comedor-antes',
    after: '/ambientes/comedor-despues',
    description: 'Pintura con una pared de color, iluminación nueva y mobiliario claro para un comedor de todos los días.',
    style: 'Cálido',
  },
  {
    id: 5,
    slug: 'habitacion',
    category: 'Habitación',
    before: '/hero/dormitorio-color-antes',
    after: '/hero/dormitorio-color-despues',
    description: 'Pared de acento, pisos recuperados, iluminación cálida y textiles nuevos para descansar mejor.',
    style: 'Cálido',
  },
  {
    id: 6,
    slug: 'jardin',
    category: 'Espacios Verdes',
    roomType: 'Jardín',
    before: '/ambientes/jardin-antes',
    after: '/ambientes/jardin-despues',
    description: 'Césped recuperado, canteros con plantas resistentes, deck de madera, sendero y luces de exterior.',
    style: 'Natural',
  },
];

export const img = (base) => `${base}.webp`;
