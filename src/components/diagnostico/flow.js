import { z } from 'zod';
import { locate } from './localities.js';

export const services = [
  [
    'Pintura',
    'pintar',
    /pintar|pintura|pinten|revoque|estuco/,
    '¿Cómo están las superficies?',
    ['En buen estado', 'Hay grietas o manchas', 'Necesitan reparación'],
  ],
  [
    'Pisos y revestimientos',
    'reformar',
    /piso|porcelanato|ceramica|revestimiento/,
    '¿Qué querés hacer con el piso o la pared?',
    ['Cambiar lo que hay', 'Colocar desde cero', 'Reparar un sector'],
  ],
  [
    'Reforma estructural',
    'reformar',
    /estructur|ampliar|tirar una pared|demol/,
    '¿Qué cambio querés evaluar con un profesional?',
    ['Abrir un ambiente', 'Ampliar la propiedad', 'Revisar daños'],
  ],
  [
    'Diseño interior',
    'disenar',
    /decor|interiorismo|diseno interior|muebles/,
    '¿Qué te gustaría mejorar?',
    ['Distribución', 'Iluminación y colores', 'Muebles y decoración'],
  ],
  [
    'Diseño exterior',
    'disenar',
    /paisaj|diseno exterior|jardin|decor.*(exterior|patio)/,
    '¿Qué tenés en mente para el exterior?',
    ['Renovar el frente', 'Armar un espacio verde', 'Crear un lugar de encuentro'],
  ],
  [
    'Mantenimiento',
    'consulta',
    /mantenimiento|humedad|filtracion|gotera|arregl|repar/,
    '¿Qué necesita atención?',
    ['Humedad o filtraciones', 'Desgaste o roturas', 'Revisión general'],
  ],
  [
    'Remodelación',
    'reformar',
    /reform|remodel|renovar|renovacion/,
    '¿Hasta dónde querés renovar?',
    ['Todo el ambiente', 'Solo un sector', 'Cambiar terminaciones'],
  ],
  ['Otra idea', 'consulta', null, '¿Qué te gustaría resolver?', []],
].map(([title, category, match, question, options]) => ({ title, category, match, question, options }));

const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export function interpret(text) {
  const phrase = normalize(text);
  // Preserve the full scope of a renovation even when the customer also lists finishes.
  const structural = services.find((s) => s.title === 'Reforma estructural');
  const renovation = services.find((s) => s.title === 'Remodelación');
  const service =
    (structural.match.test(phrase) && structural) ||
    (/\b(?:reformar|reformas?|remodelar|remodelacion)\b/.test(phrase) && renovation) ||
    services.find(
      (s) =>
        s.match?.test(phrase) && !(s.title === 'Diseño interior' && /patio|exterior|jardin/.test(phrase)),
    ) ||
    services.at(-1);
  const place = locate(text)?.city;
  const room = phrase.match(
    /\b(cocina|bano|living|dormitorio|patio|terraza|frente|comedor|galeria|jardin)\b/,
  );
  return {
    service,
    locality: place || '',
    room: room ? text.slice(room.index, room.index + room[0].length) : '',
  };
}

// Keep only campaign slugs. Never copy the URL, queries, click IDs or arbitrary referrers.
export function campaign(search) {
  const params = new URLSearchParams(search);
  const source = {
    instagram: 'instagram',
    ig: 'instagram',
    facebook: 'facebook',
    fb: 'facebook',
    meta: 'meta',
  }[params.get('utm_source')?.toLowerCase()];
  const tag = params.get('utm_campaign') || '';
  return [
    'diagnostico',
    typeof source === 'string' && source,
    /^[a-z][a-z0-9_-]{0,59}$/i.test(tag) && !/\d{7}/.test(tag) && tag,
  ]
    .filter(Boolean)
    .join('/');
}

export function lead(draft, attribution) {
  const { service, text, scope, room, locality, measurements, name, contact, consent } = draft;
  if (!service || (!text.trim() && !scope.trim()) || locality.trim().length < 2)
    throw new Error('Revisá el trabajo y la localidad.');
  if (!name.trim() || !consent) throw new Error('Falta tu nombre o la autorización de contacto.');
  const phone = contact.replace(/[\s()-]/g, '');
  const email = contact.trim();
  const byPhone = /^\+[1-9]\d{7,14}$/.test(phone);
  if (!byPhone && !z.string().email().max(254).safeParse(email).success)
    throw new Error('Ingresá un correo o un WhatsApp con código de país, por ejemplo +54 9 11 1234 5678.');
  const message = [
    'Solicitud de cotización · ' + service.title,
    text.trim(),
    scope.trim(),
    room.trim() && 'Sector · ' + room.trim(),
    measurements.trim() && 'Medidas declaradas · ' + measurements.trim(),
  ]
    .filter(Boolean)
    .join('\n');
  if (message.length > 2000)
    throw new Error(
      'Tu relato está completo. Para enviar el pedido, acortalo en ' +
        (message.length - 2000) +
        ' caracteres.',
    );
  if (locality.trim().length > 100 || scope.trim().length > 550)
    throw new Error('Revisá la extensión de la localidad y del detalle antes de enviar.');
  return {
    name,
    consent,
    locality,
    room,
    measurements,
    message,
    campaign: attribution,
    intent: 'cotizacion',
    category: service.category,
    ...(byPhone ? { phone } : { email }),
  };
}

export async function preparePhotos(files) {
  if (
    files.length > 4 ||
    files.some(
      (f) =>
        !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || !f.size || f.size > 2 * 1024 * 1024,
    )
  )
    throw new Error('Elegí hasta 4 fotos JPG, PNG o WebP de hasta 2 MB cada una.');
  return Promise.all(
    files.map(async (file) => ({
      idempotency_key: crypto.randomUUID(),
      media_type: file.type,
      base64: await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No pudimos leer la foto. Probá con otra.'));
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(file);
      }),
    })),
  );
}

// A previous receipt belongs to another request. Do not associate any new images with it.
export function delivery(client) {
  let saved;
  let done = 0;
  return async (values, photos) => {
    if (!saved) {
      if (await client.initialize()) return { status: 'existing' };
      saved = await client.submit(values);
    }
    try {
      for (; done < photos.length; done++) await client.photo(saved, photos[done]);
    } catch {
      return { status: 'partial', remaining: photos.length - done };
    }
    return { status: 'received' };
  };
}
