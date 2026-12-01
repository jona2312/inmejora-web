/**
 * Single source of truth for the public INMEJORA contact channel.
 *
 * Default destination is the business WhatsApp (+54 9 11 3906-6429).
 * Override at build time with VITE_COMMERCIAL_WHATSAPP (digits only, or +54…).
 * Numbers ending in the personal suffix 0611 are rejected and fall back to 6429,
 * so a misconfigured env cannot send visitors to the personal line.
 */
export const BUSINESS_WHATSAPP_NUMBER = '5491139066429';

const PERSONAL_SUFFIX = '0611';

export function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/** International format without "+", 10-15 digits. Personal suffix is never commercial. */
export function validCommercialWhatsapp(raw) {
  const value = digitsOnly(raw);
  if (value.length < 10 || value.length > 15) return '';
  if (value.endsWith(PERSONAL_SUFFIX)) return '';
  return value;
}

function envWhatsapp() {
  const meta = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  if (meta && meta.VITE_COMMERCIAL_WHATSAPP != null && meta.VITE_COMMERCIAL_WHATSAPP !== '') {
    return meta.VITE_COMMERCIAL_WHATSAPP;
  }
  if (typeof process !== 'undefined' && process.env && process.env.VITE_COMMERCIAL_WHATSAPP) {
    return process.env.VITE_COMMERCIAL_WHATSAPP;
  }
  return undefined;
}

export function resolveCommercialWhatsapp(raw = envWhatsapp()) {
  return validCommercialWhatsapp(raw) || BUSINESS_WHATSAPP_NUMBER;
}

export function formatPhone(number = resolveCommercialWhatsapp()) {
  const value = digitsOnly(number);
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
