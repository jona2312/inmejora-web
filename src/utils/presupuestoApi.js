import { createPendingStore } from './presupuestoPending.js';
import { presupuestoSchema } from '../schemas/presupuestoSchema.js';

const photoTypes = ['image/png', 'image/jpeg', 'image/webp'];
const REQUEST_TIMEOUT_MS = 15000;
const uuid4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const unverified = () => new Error('No pudimos verificar el recibo. Conservamos la solicitud para consultar su estado.');
const networkError = () => new Error('No pudimos confirmar el envío. Conservamos los datos y la foto; reintentá para consultar la misma solicitud.');

export function createPresupuestoClient({ store = createPendingStore(), transport = (...args) => fetch(...args), cryptography = globalThis.crypto } = {}) {
  let inFlight;
  const hash = async bytes => Array.from(new Uint8Array(await cryptography.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
  const textHash = text => hash(new TextEncoder().encode(text));
  async function describePhoto(file) {
    if (!file) return undefined;
    if (!photoTypes.includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)
      throw new Error('La foto debe ser JPG, PNG o WebP de hasta 5 MB. Podés quitarla y enviar sólo los datos.');
    return {sha256: await hash(await file.arrayBuffer()), type: file.type, size: file.size};
  }
  async function validateIntent(intent) {
    if (!intent || !uuid4.test(intent.requestKey) || !intent.form) throw unverified();
    const expectedPhoto = await describePhoto(intent.photo);
    if (JSON.stringify(expectedPhoto) !== JSON.stringify(intent.expectedPhoto) ||
        await textHash(JSON.stringify([intent.form, expectedPhoto || null])) !== intent.fingerprint) throw unverified();
    if (intent.response) await validateResponse(intent, intent.response);
    return intent;
  }
  async function validateResponse(intent, response) {
    const receipt = response?.receipt;
    const photoStatus = receipt?.photoStatus;
    if (typeof response?.id !== 'string' || !response.id.trim() || response.id.length > 128 ||
        receipt?.requestId !== await textHash(intent.requestKey) || receipt?.status !== 'received' ||
        typeof receipt.receivedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(receipt.receivedAt) ||
        !Number.isFinite(Date.parse(receipt.receivedAt)) || new Date(receipt.receivedAt).toISOString() !== receipt.receivedAt ||
        !(intent.expectedPhoto ? ['pending', 'stored'] : ['not_requested']).includes(photoStatus) ||
        response.photoSaved !== (photoStatus !== 'pending')) throw unverified();
    if (intent.response && (intent.response.id !== response.id ||
        intent.response.receipt.receivedAt !== receipt.receivedAt ||
        (intent.response.receipt.photoStatus === 'stored' && photoStatus !== 'stored'))) throw unverified();
    return {id: response.id, photoSaved: response.photoSaved, receipt: {
      requestId: receipt.requestId, receivedAt: receipt.receivedAt, status: receipt.status, photoStatus,
    }};
  }
  async function post(intent, photo) {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      let response;
      try {
        response = await transport('/api/public/presupuestos', {
          method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
          signal: controller.signal,
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({requestKey: intent.requestKey, form: intent.form, ...(intent.expectedPhoto ? {expectedPhoto: intent.expectedPhoto} : {}), photo}),
        });
      } catch { throw networkError(); }
      if (response.status === 422 && photo === null && !intent.response) {
        let refusal;
        try { refusal = await response.json(); } catch { throw unverified(); }
        if (refusal?.error === 'INVALID_SUBMISSION' && Object.keys(refusal).length === 1) {
          const current = await store.markRejected(intent.requestKey, intent.fingerprint);
          if (current.response || current.fingerprint !== intent.fingerprint) throw unverified();
          throw new Error('La solicitud fue rechazada por datos inválidos. Corregí los campos y reenviá la misma solicitud.');
        }
        throw unverified();
      }
      if (!response.ok) throw new Error(response.status === 429 ? 'Se alcanzó el límite. Conservamos tu solicitud; intentá más tarde.' : networkError().message);
      let body;
      try { body = await response.json(); } catch { throw unverified(); }
      const valid = await validateResponse(intent, body);
      return await store.saveReceipt(intent.requestKey, valid, intent.fingerprint);
    } finally { clearTimeout(deadline); }
  }
  const result = intent => ({success: true, ...intent.response});
  async function send(intent) {
    await validateIntent(intent);
    // First create or read the committed receipt; never upload bytes before it.
    intent = await post(intent, null);
    if (intent.response.receipt.photoStatus === 'pending') {
      const bytes = new Uint8Array(await intent.photo.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
      try { intent = await post(intent, {type: intent.photo.type, base64: btoa(binary)}); }
      catch (error) { return {...result(intent), photoError: error.message}; }
    }
    return result(intent);
  }
  function exclusive(work) {
    if (inFlight) return Promise.reject(new Error('La solicitud se está enviando. Esperá antes de reintentar.'));
    inFlight = Promise.resolve().then(work).finally(() => { inFlight = undefined; });
    return inFlight;
  }
  return {
    recover: async () => { const current = await store.read(); return current ? validateIntent(current) : null; },
    submit: (formData, photo = null) => exclusive(async () => {
      const parsed = presupuestoSchema.safeParse(formData);
      if (!parsed.success) throw new Error('Revisá los datos: ' + parsed.error.issues[0].message);
      const {nombre, telefono, tipo_proyecto, metraje, descripcion} = parsed.data;
      const form = {nombre, telefono, tipo_proyecto, metraje, descripcion};
      const expectedPhoto = await describePhoto(photo);
      const fingerprint = await textHash(JSON.stringify([form, expectedPhoto || null]));
      const intent = await store.create({requestKey: cryptography.randomUUID(), form, photo, expectedPhoto, fingerprint});
      return send(intent);
    }),
    resume: () => exclusive(async () => {
      const intent = await store.read();
      if (!intent) throw new Error('No hay una solicitud guardada para recuperar.');
      return send(intent);
    }),
    clear: requestKey => exclusive(() => store.clear(requestKey)),
  };
}

const client = createPresupuestoClient();
export const submitPresupuesto = (form, photo) => client.submit(form, photo);
export const recoverPresupuesto = () => client.recover();
export const resumePresupuesto = () => client.resume();
export const clearPresupuesto = requestKey => client.clear(requestKey);
