// Destino comercial único, incluso ante una configuración anterior.
export const BUSINESS_WHATSAPP_NUMBER = '5491139066429';

export function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function validCommercialWhatsapp(raw) {
  return digitsOnly(raw) === BUSINESS_WHATSAPP_NUMBER ? BUSINESS_WHATSAPP_NUMBER : '';
}

export function resolveCommercialWhatsapp() {
  return BUSINESS_WHATSAPP_NUMBER;
}

export function formatPhone(number = resolveCommercialWhatsapp()) {
  const value = validCommercialWhatsapp(number) || BUSINESS_WHATSAPP_NUMBER;
  const match = /^549(11)(\d{4})(\d{4})$/.exec(value);
  if (!value) return '';
  return match ? `+54 9 ${match[1]} ${match[2]}-${match[3]}` : `+${value}`;
}

export function buildWhatsappUrl(text, number = resolveCommercialWhatsapp()) {
  const destination = validCommercialWhatsapp(number) || BUSINESS_WHATSAPP_NUMBER;
  const base = `https://wa.me/${destination}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function phoneTelHref(number = resolveCommercialWhatsapp()) {
  const destination = validCommercialWhatsapp(number) || BUSINESS_WHATSAPP_NUMBER;
  return `tel:+${destination}`;
}

export const phoneDisplay = (number) => formatPhone(number);

// ---------------------------------------------------------------------------
// Origen de cada consulta de WhatsApp
//
// Cada enlace abre el chat con un mensaje que termina en una línea como:
//   (Origen: web inmejora.com · Presupuestos · Botón flotante · página /presupuesto · ref WEB-PRESUPUESTO)
// El CRM puede leerla con parseWhatsappOrigin() al recibir el primer mensaje.
// La línea no lleva datos personales ni parámetros de la URL.
// ---------------------------------------------------------------------------

export const WHATSAPP_ORIGINS = Object.freeze({
  home: 'Página principal',
  presupuesto: 'Presupuestos',
  cotizador: 'Cotizador',
  renderista: 'Renderista',
  catalogo: 'Catálogo',
  contacto: 'Contacto',
  planes: 'Planes',
  servicios: 'Servicios',
  proyectos: 'Proyectos',
  proveedores: 'Proveedores',
  pagos: 'Pagos',
  portal: 'Portal del cliente',
  otro: 'Otro',
});

const ORIGIN_ROUTES = [
  [/^\/$/, 'home'],
  [/^\/presupuesto(\/|$)/, 'presupuesto'],
  [/^\/portal\/(cotizaciones|budgets)(\/|$)/, 'presupuesto'],
  [/^\/(cotizador|asistente-ia)(\/|$)/, 'cotizador'],
  [/^\/portal\/(renders|upload|analizar)(\/|$)/, 'renderista'],
  [/^\/catalogo(\/|$)/, 'catalogo'],
  [/^\/contacto(\/|$)/, 'contacto'],
  [/^\/(precios|planes)(\/|$)/, 'planes'],
  [/^\/portal\/planes(\/|$)/, 'planes'],
  [/^\/servicios(\/|$)/, 'servicios'],
  [/^\/proyectos(\/|$)/, 'proyectos'],
  [/^\/(proveedores|admin\/proveedores)(\/|$)/, 'proveedores'],
  [/^\/checkout(\/|$)/, 'pagos'],
  [/^\/portal\/pagos(\/|$)/, 'pagos'],
  [/^\/portal(\/|$)/, 'portal'],
];

const SITE_LABEL = 'web inmejora.com';
const DEFAULT_WHATSAPP_MESSAGE = 'Hola INMEJORA, quiero hacer una consulta.';

/** Solo la ruta: sin query ni hash, para no arrastrar datos de la sesión al mensaje. */
export function currentPagePath() {
  if (typeof window === 'undefined' || !window.location) return '/';
  const path = String(window.location.pathname || '/').replace(/[^\w\-/.]/g, '');
  return (path || '/').slice(0, 80);
}

export function originFromPath(path = currentPagePath()) {
  const hit = ORIGIN_ROUTES.find(([pattern]) => pattern.test(path));
  return hit ? hit[1] : 'otro';
}

export function normalizeOrigin(origin, path) {
  return Object.hasOwn(WHATSAPP_ORIGINS, origin) ? origin : originFromPath(path);
}

/**
 * @param {{origin?: string, point?: string, path?: string}} [meta]
 *   origin: clave de WHATSAPP_ORIGINS; si falta se deduce de la página.
 *   point: botón o sección que abre el chat (texto corto, sin datos personales).
 */
export function whatsappOriginLine(meta = {}) {
  const path = meta.path || currentPagePath();
  const origin = normalizeOrigin(meta.origin, path);
  const point = String(meta.point ?? '').replace(/[·()\n\r]/g, ' ').trim().slice(0, 40);
  const parts = [SITE_LABEL, WHATSAPP_ORIGINS[origin], point, `página ${path}`, `ref WEB-${origin.toUpperCase()}`];
  return `(Origen: ${parts.filter(Boolean).join(' · ')})`;
}

/** Enlace al WhatsApp comercial con mensaje prellenado y línea de origen. */
export function whatsappUrl(message, meta = {}) {
  const body = String(message ?? '').trim() || DEFAULT_WHATSAPP_MESSAGE;
  return buildWhatsappUrl(`${body}\n\n${whatsappOriginLine(meta)}`);
}

/** Evento de analítica, solo si el visitante ya tiene gtag cargado. Sin datos personales. */
export function trackWhatsappClick(meta = {}) {
  const path = meta.path || currentPagePath();
  const detail = { origin: normalizeOrigin(meta.origin, path), point: meta.point || '', page: path };
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', 'whatsapp_click', detail);
    }
  } catch {
    // La analítica nunca debe impedir abrir el chat.
  }
  return detail;
}

/** Abre el chat en una pestaña nueva. Para botones que no son un <a>. */
export function openWhatsapp(message, meta = {}) {
  trackWhatsappClick(meta);
  if (typeof window !== 'undefined') window.open(whatsappUrl(message, meta), '_blank', 'noopener');
}

/**
 * Props para un <a>: el href se recalcula al hacer clic, así la página informada es la
 * actual aunque el componente no se haya vuelto a renderizar al navegar.
 */
export function whatsappLinkProps(message, meta = {}) {
  return {
    href: whatsappUrl(message, meta),
    target: '_blank',
    rel: 'noopener noreferrer',
    onClick: (event) => {
      event.currentTarget.href = whatsappUrl(message, meta);
      trackWhatsappClick(meta);
    },
  };
}

/**
 * Lee la línea de origen de un mensaje entrante. Pensado para el CRM.
 * Devuelve null si el mensaje no la trae o la referencia no es conocida.
 */
export function parseWhatsappOrigin(text) {
  const line = /\(Origen: ([^()\n]{1,300})\)\s*$/.exec(String(text ?? '').trim());
  if (!line) return null;
  const parts = line[1].split(' · ').map((part) => part.trim());
  const ref = /^ref WEB-([A-Z]{2,20})$/.exec(parts[parts.length - 1] || '');
  const origin = ref ? ref[1].toLowerCase() : '';
  if (parts[0] !== SITE_LABEL || !Object.hasOwn(WHATSAPP_ORIGINS, origin)) return null;
  const page = parts.find((part) => part.startsWith('página '));
  const middle = parts.slice(2, -1).filter((part) => !part.startsWith('página '));
  return {
    channel: 'web',
    origin,
    origin_label: WHATSAPP_ORIGINS[origin],
    point: middle[0] || null,
    page: page ? page.slice('página '.length) : null,
  };
}
