// Único lugar de la web donde vive el número de WhatsApp y se arman los enlaces de contacto.
//
// Para cambiar el número: definir VITE_WHATSAPP_NUMBER (solo dígitos, con código de país,
// sin "+" ni espacios) en el entorno de build y volver a compilar. Sin esa variable, o si
// su valor no es válido, se usa el número por defecto de abajo.

const DEFAULT_WHATSAPP_NUMBER = '5491158300611';
const SITE_LABEL = 'web inmejora.com';
const DEFAULT_MESSAGE = 'Hola INMEJORA, quiero hacer una consulta.';

export function normalizeWhatsAppNumber(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

export const WHATSAPP_NUMBER =
  normalizeWhatsAppNumber(import.meta.env?.VITE_WHATSAPP_NUMBER) || DEFAULT_WHATSAPP_NUMBER;

export function formatWhatsAppNumber(digits) {
  // Celular argentino: 54 9 + área de 2 dígitos + 8 dígitos.
  const ar = /^549(\d{2})(\d{4})(\d{4})$/.exec(digits);
  return ar ? `+54 9 ${ar[1]} ${ar[2]}-${ar[3]}` : `+${digits}`;
}

/** Número para mostrar en pantalla. */
export const WHATSAPP_DISPLAY = formatWhatsAppNumber(WHATSAPP_NUMBER);
/** href para enlaces tel: */
export const WHATSAPP_TEL_HREF = `tel:+${WHATSAPP_NUMBER}`;

function currentPage() {
  if (typeof window === 'undefined' || !window.location) return '/';
  const path = window.location.pathname || '/';
  // Solo la ruta: sin query ni hash, para no arrastrar datos de la sesión al mensaje.
  return path.length > 80 ? `${path.slice(0, 80)}…` : path;
}

/** Línea final del mensaje: de dónde viene el contacto. */
export function whatsappOrigin(source) {
  const parts = [SITE_LABEL, source, `página ${currentPage()}`].filter(Boolean);
  return `(Origen: ${parts.join(' · ')})`;
}

/**
 * Enlace de WhatsApp con mensaje prellenado.
 * @param {string} [message] texto SIN codificar; si falta se usa un saludo genérico.
 * @param {string} [source]  de qué botón o sección sale el contacto.
 */
export function whatsappUrl(message, source) {
  const body = String(message ?? '').trim() || DEFAULT_MESSAGE;
  const text = `${body}\n\n${whatsappOrigin(source)}`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * Props para un <a>: el href se recalcula al hacer clic, así la página informada es la
 * actual aunque el componente no se haya vuelto a renderizar al navegar.
 */
export function whatsappLinkProps(message, source) {
  return {
    href: whatsappUrl(message, source),
    onClick: (event) => {
      event.currentTarget.href = whatsappUrl(message, source);
    },
  };
}
