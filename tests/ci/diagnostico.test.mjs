import '../../scripts/ci/offline-guard.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  campaign,
  delivery,
  interpret,
  lead,
  preparePhotos,
  services,
} from '../../src/components/diagnostico/flow.js';
import { createProjectCoreClient, toLeadRequest } from '../../src/lib/projectCoreClient.js';

const text = 'Quiero pintar la cocina en Quilmes y cambiar el piso';
const draft = {
  ...interpret(text),
  text,
  scope: '',
  measurements: '',
  name: 'Prueba',
  contact: 'qa@example.invalid',
  consent: true,
};
const values = lead(draft, campaign('?utm_source=ig&utm_campaign=cocina_01&fbclid=ignorar'));

test('La frase conserva el pedido completo, sin inventar medidas ni aceptar marketing', () => {
  const r = toLeadRequest(values, randomUUID());
  assert.equal(r.project.category, 'pintar');
  assert.equal(r.project.locality, 'Quilmes');
  assert.equal(r.project.room, 'cocina');
  assert.equal(r.project.measurements, null);
  assert.ok(r.project.description.includes(text));
  assert.equal(r.source.campaign, 'diagnostico/instagram/cocina_01');
  assert.equal(r.source.path, '/');
  assert.equal(r.consent.marketing, false);
  assert.equal(r.intent, 'cotizacion');
  assert.equal(r.contact.channel, 'email');
  assert.equal(interpret('Quiero una pileta').locality, '');
  assert.equal(interpret('Decoración de patio').service.title, 'Diseño exterior');
});
test('Opciones sin dictado, un contacto y declaración literal', () => {
  for (const service of services) {
    const result = toLeadRequest(
      lead(
        {
          ...draft,
          service,
          text: '',
          scope: 'Solo un sector',
          measurements: '3 x 4 m',
          contact: '+54 9 11 0000 0000',
        },
        'diagnostico',
      ),
      randomUUID(),
    );
    assert.equal(result.contact.phone, '+5491100000000');
    assert.equal(result.contact.email, undefined);
    assert.equal(result.project.measurements.declared, '3 x 4 m');
  }
});
test('No copia enlaces, identificadores de clic o datos de contacto de la URL', () => {
  assert.equal(
    campaign('?utm_source=fb&utm_campaign=prueba%40example.org&fbclid=123'),
    'diagnostico/facebook',
  );
  assert.equal(campaign('?utm_source=desconocido&utm_campaign=cel_1145678912'), 'diagnostico');
});
test('Consentimiento, contacto, localidad y alcance obligatorios', () => {
  for (const change of [
    { consent: false },
    { name: ' ' },
    { contact: 'hola' },
    { locality: ' ' },
    { text: '', scope: '' },
  ])
    assert.throws(() => lead({ ...draft, ...change }, 'diagnostico'));
});
test('No admite un documento ni fotos grandes o vacías', async () => {
  for (const file of [
    { type: 'application/pdf', size: 1 },
    { type: 'image/png', size: 2097153 },
    { type: 'image/jpeg', size: 0 },
  ])
    await assert.rejects(preparePhotos([file]));
});
test('Un recibo anterior no confirma un pedido nuevo ni recibe sus imágenes', async () => {
  const send = delivery({ initialize: async () => ({ project_id: randomUUID() }) });
  assert.deepEqual(await send(values, [{}]), { status: 'existing' });
});
test('Una foto pendiente reusa su clave sin repetir el lead ni las fotos aceptadas', async () => {
  const calls = [];
  const send = delivery({
    initialize: async () => null,
    submit: async () => {
      calls.push('lead');
      return {};
    },
    photo: async (_, photo) => {
      calls.push(photo.idempotency_key);
      if (calls.length === 3) throw new Error();
    },
  });
  const images = [{ idempotency_key: '1' }, { idempotency_key: '2' }];
  assert.deepEqual(await send(values, images), { status: 'partial', remaining: 1 });
  assert.deepEqual(await send(values, images), { status: 'received' });
  assert.deepEqual(calls, ['lead', '1', '2', '2']);
});
test('Pérdida de respuesta conserva el pedido y exige un recibo válido', async () => {
  const bodies = [];
  const client = createProjectCoreClient({
    enabled: () => true,
    fetchImpl: async (path, opts) => {
      if (path.endsWith('/current'))
        return { ok: true, json: async () => ({ csrf_token: 'a'.repeat(64), receipt: null }) };
      assert.equal(path, '/api/v1/leads');
      bodies.push(opts.body);
      if (bodies.length === 1) throw new Error();
      return { ok: true, json: async () => ({ status: 'received' }) };
    },
  });
  const send = delivery(client);
  await assert.rejects(send(values, []), { code: 'CORE_UNAVAILABLE' });
  await assert.rejects(send(values, []), { code: 'INVALID_CORE_RESPONSE' });
  assert.equal(bodies[0], bodies[1]);
});

test('Las preguntas habladas tienen MP3 local y no usan la voz predeterminada del sistema', async () => {
  const { readFile } = await import('node:fs/promises');
  const base = new URL('../../src/components/diagnostico/', import.meta.url);
  const clips = JSON.parse(await readFile(new URL('preguntas.json', base), 'utf8'));
  const questions = [
    '¿Qué te gustaría hacer en tu espacio?',
    '¿En qué localidad es el trabajo?',
    'Revisá el pedido y dejá tu nombre y un medio de contacto.',
    ...services.map(s => s.question)
  ];
  for (const question of questions) {
    assert.match(clips[question], /^data:audio\/mpeg;base64,/);
    assert.ok(Buffer.from(clips[question].split(',')[1], 'base64').length > 1000);
  }
  assert.doesNotMatch(await readFile(new URL('Voice.jsx', base), 'utf8'), /speechSynthesis/);
});
