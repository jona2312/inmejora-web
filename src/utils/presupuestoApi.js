const RATE_LIMIT_KEY = 'inmejora_presupuestos_rate_limit';
const MAX_REQUESTS_PER_HOUR = 5;

const checkRateLimit = () => {
  try {
    const storedStr = localStorage.getItem(RATE_LIMIT_KEY);
    const now = Date.now();
    let requests = [];

    if (storedStr) {
      const stored = JSON.parse(storedStr);
      // Filter out requests older than 1 hour
      requests = stored.filter(time => now - time < 3600000);
    }

    if (requests.length >= MAX_REQUESTS_PER_HOUR) {
      return { allowed: false, error: 'Has alcanzado el límite de solicitudes. Intentá más tarde.' };
    }

    requests.push(now);
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(requests));
    return { allowed: true };
  } catch (e) {
    return { allowed: true }; // Failsafe
  }
};

export const generateWhatsAppLink = (data) => {
  const message = `🎯 NUEVO PRESUPUESTO\nNombre: ${data.nombre}\nTeléfono: ${data.telefono}\nTipo: ${data.tipo_proyecto}\nMetraje: ${data.metraje}m²\nDescripción: ${data.descripcion}`;
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/5491158300611?text=${encodedMessage}`;
};

const RECEIPT = 'inmejora_quote_pending_v1';
let pending;

async function encodePhoto(file) {
  if (!file) return null;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)
    throw new Error('Elegí una foto JPG, PNG o WebP de hasta 5 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return {type: file.type, base64: btoa(binary)};
}

export const submitPresupuesto = async (formData, photoFile) => {
  if (formData.website) throw new Error('Solicitud inválida');
  const {nombre, telefono, tipo_proyecto, metraje, descripcion} = formData;
  const form = {nombre, telefono, tipo_proyecto, metraje, descripcion};
  const photo = await encodePhoto(photoFile);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([form, photo])));
  const fingerprint = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  try { pending = JSON.parse(sessionStorage.getItem(RECEIPT)) ?? pending; } catch { /* Memory covers this page. */ }
  if (pending?.fingerprint !== fingerprint || typeof pending?.key !== 'string') {
    const rate = checkRateLimit();
    if (!rate.allowed) throw new Error(rate.error);
    pending = {fingerprint, key:crypto.randomUUID()};
    try { sessionStorage.setItem(RECEIPT, JSON.stringify(pending)); } catch { /* Never store contact or photo bytes. */ }
  }
  const requestKey = pending.key;
  const res = await fetch('/api/public/presupuestos', {
    method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({requestKey,form,photo})
  });
  if (!res.ok) throw new Error(res.status === 429 ? 'Se alcanzó el límite. Intentá más tarde.' : 'No pudimos confirmar el guardado. Reintentá con los mismos datos.');
  const receipt = await res.json();
  if (typeof receipt.id !== 'string' || !receipt.id || typeof receipt.photoSaved !== 'boolean')
    throw new Error('No pudimos verificar el recibo del pedido.');
  if (receipt.photoSaved && pending?.key === requestKey) {
    pending = undefined;
    try {
      if (JSON.parse(sessionStorage.getItem(RECEIPT))?.key === requestKey) sessionStorage.removeItem(RECEIPT);
    } catch { /* Volatile storage can be unavailable. */ }
  }
  return {success:true,id:receipt.id,photoSaved:receipt.photoSaved,payload:form,whatsappLink:generateWhatsAppLink(form)};
};
