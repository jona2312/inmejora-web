// Analítica (Google Analytics y Microsoft Clarity) condicionada al consentimiento.
// Nada de esto se carga hasta que la persona elige "Aceptar todo"; con
// "Solo esenciales" o sin elección, no sale ningún pedido a esos servicios.

export const CONSENT_KEY = 'inmejora_cookie_consent';
export const GA_ID = 'G-YRGYGVND3E';
export const CLARITY_ID = 'wexia9sgu8';

export function readConsent(storage) {
  try {
    return (storage ?? window.localStorage).getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent(storage) {
  return readConsent(storage) === 'all';
}

export function saveConsent(value, storage) {
  try {
    (storage ?? window.localStorage).setItem(CONSENT_KEY, value);
  } catch {
    // Sin almacenamiento disponible: se trata como no aceptado.
  }
}

let loaded = false;

function addScript(src) {
  const el = document.createElement('script');
  el.async = true;
  el.src = src;
  document.head.appendChild(el);
}

export function loadAnalytics() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  addScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);

  window.clarity =
    window.clarity ||
    function clarity() {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
  addScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}

// Se llama al iniciar la app: respeta la elección guardada en visitas anteriores.
export function initAnalyticsFromConsent() {
  if (hasAnalyticsConsent()) loadAnalytics();
}
