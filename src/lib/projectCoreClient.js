import { z } from 'zod';
import { hasAnalyticsConsent, CONSENT_KEY } from '../utils/analytics.js';

// This is a transport/response contract, never an ownership decision.
const receiptSchema = z.object({
  schema_version: z.literal('intake-result.v1'), user_id: z.string().uuid().nullable(),
  client_id: z.string().uuid(), project_id: z.string().uuid(), lead_id: z.string().uuid(), conversation_id: z.string().uuid(),
  status: z.literal('received'), project_state: z.literal('submitted'), revision: z.literal(1), next_action: z.literal('await_operator'),
}).strict();
const state = z.enum(['draft', 'submitted', 'active', 'awaiting_client', 'completed', 'cancelled', 'archived']);
const viewSchema = z.object({
  project: z.object({id: z.string().uuid(), core_state: state}),
  conversation: z.object({id: z.string().uuid(), project_id: z.string().uuid()}),
});
const publicThreadSchema = z.object({
  conversation: z.object({id:z.string().uuid(), project_id:z.string().uuid(), mode:z.enum(['paused','human']), revision:z.number().int().positive()}),
  events: z.array(z.object({id:z.string().uuid(), sequence:z.number().int().positive(), kind:z.string(), content:z.string(),
    visibility:z.literal('client'), actor_user_id:z.null(), created_at:z.string()})),
  can_message:z.boolean(), can_handoff:z.literal(false),
});
export class ProjectCoreError extends Error {
  constructor(code, status = 0) { super(code); this.code = code; this.status = status; }
}
const gallerySchema = z.object({
  schema_version:z.literal('private-gallery.v1'), project_id:z.string().uuid(), conversation_id:z.string().uuid(),
  photos:z.array(z.object({id:z.string().uuid(),conversation_id:z.string().uuid(),media_type:z.enum(['image/png','image/jpeg','image/webp']),
    created_at:z.string().datetime(),source:z.literal('web_upload')}).strict()).max(4),
  render_generation:z.object({enabled:z.literal(false),status:z.literal('BLOCKED_SOURCE_EXPORT')}).strict(),
  render_results_enabled:z.literal(true).optional(),
}).strict();
const renderResultsSchema=z.object({
  schema_version:z.literal('render-gallery.v1'),project_id:z.string().uuid(),
  results:z.array(z.object({id:z.string().uuid(),attempt_id:z.string().uuid(),conversation_id:z.string().uuid(),
    media_type:z.enum(['image/png','image/jpeg','image/webp']),created_at:z.string().datetime(),
    artifact_sha256:z.string().regex(/^[a-f0-9]{64}$/),
    explanation:z.object({geometry_lock:z.enum(['conservar','modificar','redisenar']),changed:z.array(z.string()),kept:z.array(z.string()),source:z.enum(['brief','visual_review'])}).strict().nullable()}).strict()),
  jobs:z.array(z.object({attempt_id:z.string().uuid(),conversation_id:z.string().uuid(),state:z.enum(['pending','uncertain','in_review','failed','succeeded'])}).strict()),
}).strict();
const feedbackSchema=z.object({schema_version:z.literal('render-feedback.v1'),project_id:z.string().uuid(),revision:z.number().int().nonnegative(),
  can_feedback:z.boolean(),can_select:z.boolean(),can_adjust:z.boolean(),
  feedback:z.object({revision:z.number().int().positive(),artifact_id:z.string().uuid(),
    action:z.enum(['select','adjust']),created_at:z.string().datetime(),attempt_id:z.string().uuid().nullable(),
    artifact_sha256:z.string().regex(/^[a-f0-9]{64}$/).nullable(),confirmed_by_customer:z.boolean()}).strict().nullable()}).strict();
const feedbackMutationSchema=z.discriminatedUnion('action',[
  z.object({artifact_id:z.string().uuid(),action:z.literal('select'),expected_revision:z.number().int().nonnegative(),
    attempt_id:z.string().uuid(),artifact_sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
  z.object({artifact_id:z.string().uuid(),action:z.literal('adjust'),expected_revision:z.number().int().nonnegative()}).strict(),
]);
// Read-only transport contract. Core owns client identity, eligibility and quota.
const allowanceCount=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const renderAllowanceSchema=z.object({
  schema_version:z.literal('render-delivery-quota.v1'),policy_version:z.literal('delivery-three.v1'),
  initial_allowance:z.literal(3),available:allowanceCount,held:allowanceCount,delivered:allowanceCount,
  recharge_required:z.boolean(),consumes_on:z.literal('customer_acceptance'),payment_enabled:z.literal(false),
}).strict();
// This only selects a UI transport. Admission, session and ownership remain Core decisions.
// Keep the existing local profile; the separately built controlled profile requires HTTPS.
export function localCoreEnabled(env = import.meta.env ?? {}, location = globalThis.location) {
  return (env.DEV === true && env.MODE === 'project-core-local' &&
    location?.protocol === 'http:' && location?.hostname === '127.0.0.1') ||
    (env.PROD === true && env.MODE === 'project-core-controlled' && location?.protocol === 'https:');
}
// Only the four validated labels, never raw URLs, click IDs or contact fields.
export function validatedUtm(search) {
  if (!search) return {};
  const params = new URLSearchParams(search);
  const fields = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const values = params.getAll(key);
    if (values.length !== 1) continue;
    const value = values[0];
    if (!/^[a-z][a-z0-9_-]{0,59}$/i.test(value) || /\d{7}/.test(value)) continue;
    if (key === 'utm_source' && !/^(instagram|ig|facebook|fb|meta|whatsapp|wa|google|google_business|maps|web)$/i.test(value)) continue;
    fields[key] = value;
  }
  return fields;
}
const storageKey = 'inmejora.utm.v1';
const lifetime = 30 * 60 * 1000;
let landing;
function forget() {
  landing = undefined;
  try { globalThis.sessionStorage?.removeItem(storageKey); } catch { /* unavailable */ }
}
export function captureLanding(initial = false) {
  if (!hasAnalyticsConsent()) { forget(); return; }
  const now = Date.now();
  if (landing && (landing.at > now || now - landing.at >= lifetime)) forget();
  if (landing) return;
  const search = globalThis.location?.search || '';
  const tagged = [...new URLSearchParams(search).keys()].some(k => k.startsWith('utm_'));
  const nav = globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.type;
  const ref = globalThis.document?.referrer;
  const internal = ref && new URL(ref).origin === globalThis.location?.origin;
  // A new tagged entrance starts a fresh attribution. Never combine fragments across visits.
  if (initial && !tagged && (nav === 'reload' || nav === 'back_forward' || internal || !nav)) {
    try {
      const saved = JSON.parse(globalThis.sessionStorage?.getItem(storageKey) || 'null');
      if (Number.isSafeInteger(saved?.at) && saved.at <= now && now - saved.at < lifetime &&
          saved.tags && Object.values(saved.tags).every(v => typeof v === 'string')) {
        const tags = validatedUtm(new URLSearchParams(saved.tags).toString());
        if (Object.keys(tags).length && Object.keys(tags).length === Object.keys(saved.tags).length) {
          landing = {at:saved.at, tags};
          return;
        }
      }
    } catch { /* invalid or blocked storage */ }
  }
  forget();
  const tags = validatedUtm(search);
  if (!Object.keys(tags).length) return;
  landing = {at:now, tags};
  try { globalThis.sessionStorage?.setItem(storageKey, JSON.stringify(landing)); } catch { /* memory only */ }
}
captureLanding(true);
globalThis.addEventListener?.('storage', event => {
  if ((event.key === CONSENT_KEY || event.key === null) && !hasAnalyticsConsent()) forget();
});
function attributedTags() {
  if (!hasAnalyticsConsent() || (landing && (Date.now() < landing.at || Date.now() - landing.at >= lifetime))) forget();
  return landing?.tags || {};
}
function diagnosticLabel(tags) {
  const channel = /^(ig|instagram)$/i.test(tags.utm_source) ? 'instagram'
    : /^(fb|facebook)$/i.test(tags.utm_source) ? 'facebook'
    : /^meta$/i.test(tags.utm_source) ? 'meta' : null;
  return ['diagnostico', channel, tags.utm_campaign].filter(Boolean).join('/');
}

export function toLeadRequest(values, key) {
  const quote = values.intent === 'cotizacion';
  const tags = attributedTags();
  return {
    schema_version: 'lead.v1', idempotency_key: key,
    source: {channel: 'web', path: quote ? '/' : '/contacto', campaign: quote && values.campaign ? diagnosticLabel(tags) : null,
      ...(Object.keys(tags).length ? {utm: tags} : {})},
    project: {category: values.category || 'consulta', locality: values.locality.trim(), zone: null, property_type: 'otro', room: values.room?.trim() || null,
      measurements: values.measurements?.trim() ? {declared:values.measurements.trim()} : null, description: values.message.trim()},
    preferences: {materials: values.materials?.trim() || null, style: null}, attachment_refs: [], intent: quote ? 'cotizacion' : 'asesoria',
    contact: quote && values.phone
      ? {name: values.name.trim(), channel: 'whatsapp', phone: values.phone}
      : {name: values.name.trim(), channel: 'email', email: values.email.trim()},
    consent: {contact_requested: values.consent === true, notice_version: 'LOCAL-FIXTURE-1', marketing: false},
  };
}

export function createProjectCoreClient({fetchImpl = globalThis.fetch.bind(globalThis), enabled = localCoreEnabled, timeoutMs = 8000} = {}) {
  let csrf, initialization, pendingBody, submission, pendingMessage, messageSubmission, pendingFeedback, feedbackSubmission;
  async function request(path, method = 'GET', body) {
    if (!enabled()) throw new ProjectCoreError('LOCAL_CORE_DISABLED');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl('/api/v1' + path, {method, credentials: 'same-origin', redirect: 'error', signal: controller.signal,
        headers: {'Content-Type': 'application/json', ...(csrf ? {'X-CSRF-Token': csrf} : {})},
        ...(body === undefined ? {} : {body: JSON.stringify(body)})});
      if (!response.ok) throw new ProjectCoreError('CORE_HTTP_' + response.status, response.status);
      try {return await response.json();} catch {throw new ProjectCoreError('INVALID_CORE_RESPONSE');}
    } catch (error) {
      if (error instanceof ProjectCoreError) throw error;
      throw new ProjectCoreError(error.name === 'AbortError' ? 'CORE_TIMEOUT' : 'CORE_UNAVAILABLE');
    } finally {clearTimeout(timer);}
  }
  function context(view, receipt) {
    const parsed = viewSchema.safeParse(view);
    if (!parsed.success || parsed.data.project.id !== receipt.project_id || parsed.data.conversation.id !== receipt.conversation_id || parsed.data.conversation.project_id !== receipt.project_id)
      throw new ProjectCoreError('INVALID_CORE_CONTEXT');
    return {project_id: receipt.project_id, conversation_id: receipt.conversation_id, state: parsed.data.project.core_state};
  }
  async function current() {
    const data = await request('/intakes/current');
    if (typeof data.csrf_token !== 'string' || data.csrf_token.length !== 64) throw new ProjectCoreError('INVALID_CORE_RESPONSE');
    csrf = data.csrf_token;
    if (data.receipt === null) return null;
    const parsed = receiptSchema.safeParse(data.receipt);
    if (!parsed.success) throw new ProjectCoreError('INVALID_CORE_RESPONSE');
    const result = context(data.project, parsed.data);
    forget();
    return result;
  }
  function initialize() {
    if (!initialization) initialization = (async () => {
      try {return await current();} catch (error) {
        // Only initial absence of a capability creates a session. Failed POSTs never rotate it.
        if (error.status !== 401) throw error;
        const session = await request('/intake-sessions', 'POST', {});
        if (typeof session.csrf_token !== 'string' || session.csrf_token.length !== 64) throw new ProjectCoreError('INVALID_CORE_RESPONSE');
        csrf = session.csrf_token; return null;
      }
    })().catch(error => {initialization = undefined; throw error;});
    return initialization;
  }
  function submit(values) {
    if (submission) return submission;
    pendingBody ??= toLeadRequest(values, globalThis.crypto.randomUUID());
    submission = (async () => {
      const existing = await initialize(); if (existing) return existing;
      if (pendingBody.source.utm && !Object.keys(attributedTags()).length) {
        delete pendingBody.source.utm;
        if (pendingBody.source.campaign) pendingBody.source.campaign = 'diagnostico';
      }
      const data = await request('/leads', 'POST', pendingBody);
      const parsed = receiptSchema.safeParse(data);
      if (!parsed.success) throw new ProjectCoreError('INVALID_CORE_RESPONSE');
      forget();
      return context(await request('/projects/' + parsed.data.project_id), parsed.data);
    })().catch(error => {if (error.status === 422) pendingBody = undefined; throw error;}).finally(() => {submission = undefined;});
    return submission;
  }
  function threadPath(context) {
    if (!z.string().uuid().safeParse(context.project_id).success || !z.string().uuid().safeParse(context.conversation_id).success)
      throw new ProjectCoreError('INVALID_THREAD_IDS');
    return '/projects/' + context.project_id + '/conversations/' + context.conversation_id;
  }
  function publicThread(data, context) {
    const parsed = publicThreadSchema.safeParse(data);
    if (!parsed.success || parsed.data.conversation.id !== context.conversation_id || parsed.data.conversation.project_id !== context.project_id ||
      parsed.data.events.some((e,i,all)=>i>0 && e.sequence<=all[i-1].sequence)) throw new ProjectCoreError('INVALID_PUBLIC_THREAD');
    return {mode:parsed.data.conversation.mode, can_message:parsed.data.can_message,
      events:parsed.data.events.map(({id,sequence,kind,content,created_at})=>({id,sequence,kind,content,created_at}))};
  }
  async function thread(context) {
    await initialize();
    return publicThread(await request(threadPath(context)),context);
  }
  function message(context, content) {
    if (messageSubmission) return messageSubmission;
    const path=threadPath(context)+'/messages';
    if (pendingMessage && pendingMessage.path!==path) return Promise.reject(new ProjectCoreError('PENDING_THREAD_MISMATCH'));
    pendingMessage ??= {path,body:{idempotency_key:globalThis.crypto.randomUUID(),content,visibility:'client'}};
    messageSubmission=(async()=>{
      await initialize();
      const result=publicThread(await request(path,'POST',pendingMessage.body),context);
      pendingMessage=undefined;
      return result;
    })().catch(error=>{if(error.status===422)pendingMessage=undefined;throw error;}).finally(()=>{messageSubmission=undefined;});
    return messageSubmission;
  }
  async function photo(context, body) {
    await initialize();
    const result=await request('/projects/'+context.project_id+'/web-photos','POST',body);
    if(result.status!=='stored' || !z.string().uuid().safeParse(result.id).success) throw new ProjectCoreError('INVALID_PHOTO_RECEIPT');
    return result;
  }
  async function gallery(context) {
    threadPath(context);
    await initialize();
    // Core authorizes this project and verifies each photo belongs to it.
    // Conversation IDs preserve provenance; none authorizes this project-level view.
    // Core may return its primary conversation while the caller is in another thread.
    const parsed=gallerySchema.safeParse(await request('/projects/'+context.project_id+'/gallery'));
    if(!parsed.success || parsed.data.project_id!==context.project_id ||
      new Set(parsed.data.photos.map(p=>p.id)).size!==parsed.data.photos.length)
      throw new ProjectCoreError('INVALID_PRIVATE_GALLERY');
    return parsed.data;
  }
  function galleryPhotoPath(context, id) {
    if(!enabled()) throw new ProjectCoreError('LOCAL_CORE_DISABLED');
    threadPath(context);
    if(!z.string().uuid().safeParse(id).success) throw new ProjectCoreError('INVALID_PHOTO_ID');
    return '/api/v1/projects/'+context.project_id+'/gallery/'+id;
  }
  async function renderResults(context) {
    threadPath(context); await initialize();
    const parsed=renderResultsSchema.safeParse(await request('/projects/'+context.project_id+'/render-results'));
    if(!parsed.success || parsed.data.project_id!==context.project_id ||
      new Set(parsed.data.results.map(r=>r.id)).size!==parsed.data.results.length ||
      new Set(parsed.data.jobs.map(j=>j.attempt_id)).size!==parsed.data.jobs.length ||
      parsed.data.results.some(r=>!parsed.data.jobs.some(j=>j.attempt_id===r.attempt_id && j.conversation_id===r.conversation_id && j.state==='succeeded')))
      throw new ProjectCoreError('INVALID_RENDER_GALLERY');
    return parsed.data;
  }
  function renderResultPath(context,id) {
    return galleryPhotoPath(context,id).replace('/gallery/','/render-results/');
  }
  function validFeedback(data,context) {
    const parsed=feedbackSchema.safeParse(data);
    if(!parsed.success || parsed.data.project_id!==context.project_id ||
      (parsed.data.feedback ? parsed.data.feedback.revision!==parsed.data.revision : parsed.data.revision!==0) ||
      (parsed.success && parsed.data.feedback?.confirmed_by_customer && (parsed.data.feedback.action!=='select' || !parsed.data.feedback.attempt_id || !parsed.data.feedback.artifact_sha256)))
      throw new ProjectCoreError('INVALID_RENDER_FEEDBACK');
    return parsed.data;
  }
  async function renderFeedback(context) {
    const pending=pendingFeedback;
    threadPath(context); await initialize();
    const path='/projects/'+context.project_id+'/render-feedback';
    const view=validFeedback(await request(path),context);
    // An authorized newer revision resolves or supersedes the uncertain action.
    // Reading it never retries a POST or claims that our prior action succeeded.
    // Never discard an in-flight or subsequently replaced request, another
    // project's receipt, or a receipt whose expected revision is still current.
    if(pending && pendingFeedback===pending && !feedbackSubmission && pending.path===path && view.revision>pending.body.expected_revision)
      pendingFeedback=undefined;
    return view;
  }
  async function renderAllowance(context) {
    threadPath(context); await initialize();
    const parsed=z.object({schema_version:z.literal('project-render-requests.v1'),project_id:z.string().uuid(),
      allowance:renderAllowanceSchema.nullable()}).safeParse(await request('/projects/'+context.project_id+'/render-requests'));
    if(!parsed.success || parsed.data.project_id!==context.project_id) throw new ProjectCoreError('INVALID_RENDER_ALLOWANCE');
    return parsed.data.allowance;
  }
  function feedback(context,input) {
    threadPath(context);
    const body=feedbackMutationSchema.parse(input);
    const path='/projects/'+context.project_id+'/render-feedback';
    // A lost response retries the exact version/revision; never silently apply
    // another selection under its prior request key.
    if(pendingFeedback && (pendingFeedback.path!==path || Object.keys(body).some(key=>pendingFeedback.body[key]!==body[key])))
      return Promise.reject(new ProjectCoreError('PENDING_FEEDBACK_MISMATCH'));
    if(feedbackSubmission) return feedbackSubmission;
    pendingFeedback ??= {path,body:{...body,request_key:globalThis.crypto.randomUUID()}};
    feedbackSubmission=(async()=>{await initialize();const view=validFeedback(await request(path,'POST',pendingFeedback.body),context);pendingFeedback=undefined;return view;})()
      .catch(error=>{if([403,404,409,422].includes(error.status))pendingFeedback=undefined;throw error;}).finally(()=>{feedbackSubmission=undefined;});
    return feedbackSubmission;
  }
  return {initialize, submit, current, thread, message, photo, gallery, galleryPhotoPath, renderResults, renderResultPath, renderFeedback, renderAllowance, feedback};
}
