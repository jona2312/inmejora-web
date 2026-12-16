import { z } from 'zod';
import { declaredPlan } from './planning.js';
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
    'Reformas generales',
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
  const renovation = services.find((s) => s.title === 'Reformas generales');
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

// https://www.argentina.gob.ar/pais/codigo-telefonia
// Only strip a local 15 at an actual area boundary.
const areas =
  `11 220 2202 221 2221 2223 2224 2225 2226 2227 2229 223 2241 2242 2243 2244 2245 2246 2252 2254 2255
2257 2261 2262 2264 2265 2266 2267 2268 2271 2272 2273 2274 2281 2283 2284 2285 2286 2291 2292 2296
2297 230 2302 2314 2316 2317 2320 2323 2324 2325 2326 2331 2333 2334 2335 2336 2337 2338 2342 2343
2344 2345 2346 2352 2353 2354 2355 2356 2357 2358 236 237 2392 2393 2394 2395 2396 2473 2474 2475
2477 2478 249 260 261 2622 2624 2625 2626 263 264 2646 2647 2648 2651 2655 2656 2657 2658 266 280
2901 2902 2903 291 2920 2921 2922 2923 2924 2925 2926 2927 2928 2929 2931 2932 2933 2934 2935 2936
294 2940 2942 2945 2946 2948 2952 2953 2954 2962 2963 2964 2966 297 2972 298 2982 2983 299 3327 3329
336 3382 3385 3387 3388 3400 3401 3402 3404 3405 3406 3407 3408 3409 341 342 343 3435 3436 3437 3438
3442 3444 3445 3446 3447 345 3454 3455 3456 3458 3460 3462 3463 3464 3465 3466 3467 3468 3469 3471
3472 3476 348 3482 3483 3487 3489 3491 3492 3493 3496 3497 3498 351 3521 3522 3524 3525 353 3532
3533 3537 3541 3542 3543 3544 3546 3547 3548 3549 3562 3563 3564 3571 3572 3573 3574 3575 3576 358
3582 3583 3584 3585 362 364 370 3711 3715 3716 3718 3721 3725 3731 3734 3735 3741 3743 3751 3754
3755 3756 3757 3758 376 3772 3773 3774 3775 3777 3781 3782 3786 379 380 381 3821 3825 3826 3827 383
3832 3835 3837 3838 3841 3843 3844 3845 3846 385 3854 3855 3856 3857 3858 3861 3862 3863 3865 3867
3868 3869 387 3873 3876 3877 3878 388 3885 3886 3887 3888 3891 3892 3894`.split(/\s+/);

export function nationalMobile(value) {
  const input = value.replace(/[\s()-]/g, '');
  if (!/^(?:\+?54(?:9)?)?\d+$/.test(input)) return '';
  let number = input.replace(/^\+?549?/, '').replace(/^0/, '');
  if (number.length === 12) {
    const options = areas.filter((area) => number.startsWith(area + '15'));
    if (options.length !== 1) return '';
    const area = options[0];
    number = area + number.slice(area.length + 2);
  }
  return number.length === 10 && areas.some((area) => number.startsWith(area)) ? number : '';
}

export function contactFor({ channel, email, phone, prefix, customPrefix }) {
  if (channel === 'email') {
    if (!z.string().email().max(254).safeParse(email.trim()).success)
      throw new Error('Ingresá un correo válido.');
    return { email: email.trim() };
  }
  if (channel !== 'whatsapp') throw new Error('Elegí un medio de contacto.');
  if (prefix === '+549') {
    const number = nationalMobile(phone);
    if (!number) throw new Error('Revisá el código de área y el número. Deben sumar 10 dígitos.');
    return { phone: prefix + number };
  }
  if (prefix === '+') prefix = customPrefix.trim();
  const compact = phone.replace(/[\s()-]/g, '');
  const full = compact.startsWith(prefix) ? compact : prefix + compact;
  if (
    !/^\+[1-9]\d{0,2}$/.test(prefix) ||
    prefix.startsWith('+54') ||
    !/^\+[1-9]\d{7,14}$/.test(full) ||
    full.length - prefix.length < 6
  )
    throw new Error('Revisá el prefijo internacional y el número de WhatsApp.');
  return { phone: full };
}

export function lead(draft, attribution) {
  const { service, text, scope, room, locality, measurements, name, consent } = draft;
  if (!service || (!text.trim() && !scope.trim()) || locality.trim().length < 2)
    throw new Error('Revisá el trabajo y la localidad.');
  if (!name.trim() || !consent) throw new Error('Falta tu nombre o la autorización de contacto.');
  const contact = contactFor(draft);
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
  const planning = declaredPlan(draft);
  return {
    ...(Object.keys(planning).length && { planning }),
    name,
    consent,
    locality:
      locality === 'Ruta 2' && draft.reference?.trim() ? locality + ' · ' + draft.reference.trim() : locality,
    room,
    measurements,
    message,
    campaign: attribution,
    intent: 'cotizacion',
    category: service.category,
    ...contact,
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
