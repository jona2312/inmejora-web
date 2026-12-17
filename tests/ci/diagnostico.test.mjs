import '../../scripts/ci/offline-guard.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import {
  campaign,
  delivery,
  interpret,
  lead,
  preparePhotos,
  services,
} from '../../src/components/diagnostico/flow.js';
import {
  readPlanning,
  investmentOptions,
  startOptions,
  monetary,
} from '../../src/components/diagnostico/planning.js';
import { locate, confirmPlace } from '../../src/components/diagnostico/localities.js';
import { createProjectCoreClient, toLeadRequest } from '../../src/lib/projectCoreClient.js';

const text = 'Quiero pintar la cocina en Quilmes y cambiar el piso';
const draft = {
  ...interpret(text),
  text,
  scope: '',
  measurements: '',
  name: 'Prueba',
  channel: 'email',
  email: 'qa@example.invalid',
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
          channel: 'whatsapp',
          prefix: '+549',
          phone: '+54 9 11 0000 0000',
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
    { email: 'hola' },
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

test('Las preguntas habladas tienen audio local y no usan la voz predeterminada del sistema', async () => {
  const { readFile } = await import('node:fs/promises');
  const base = new URL('../../src/components/diagnostico/', import.meta.url);
  const { clips, prompts } = JSON.parse(await readFile(new URL('preguntas.json', base), 'utf8'));
  assert.equal(prompts.welcome.text, 'Hola, soy la asistente virtual de INMEJORA. Contame, ¿qué te gustaría cambiar?');
  assert.equal(prompts.welcome.clip, 'bienvenida-breve');
  const greeting = clips[prompts.welcome.clip];
  assert.match(greeting, /^data:audio\/wav;base64,/);
  // Exact WAV selected in the voice comparison, including its pauses.
  assert.equal(
    createHash('sha256').update(Buffer.from(greeting.split(',')[1], 'base64')).digest('hex'),
    '79a887247bbd59f43f203ede8c0421fc156c6de8919f85ddda701e033fa7e32e',
  );
  const questions = [
    ...Object.values(prompts)
      .map((p) => p.clip)
      .filter((clip) => clip && clip !== prompts.welcome.clip),
    '¿En qué localidad es el trabajo?',
    'Revisá el pedido y dejá tu nombre y un medio de contacto.',
    'confirm-bera',
    'confirm-quilmes',
    'pintura',
    'pisos',
    'plan',
    'reforma',
    ...services.map((s) => s.question),
  ];
  for (const question of questions) {
    assert.match(clips[question], /^data:audio\/mpeg;base64,/);
    assert.ok(Buffer.from(clips[question].split(',')[1], 'base64').length > 1000);
  }
  assert.doesNotMatch(await readFile(new URL('Voice.jsx', base), 'utf8'), /speechSynthesis/);
});

test('Solo una sugerencia de voz confirmada puede corregir una localidad dudosa', () => {
  for (const fragment of ['vera satélite', 'velas atari', 'verás atari', 'bera zategui']) {
    const phrase = 'Quiero reformar mi cocina en ' + fragment + ' y empezar en marzo';
    assert.equal(locate(phrase), null);
    assert.equal(interpret(phrase).locality, '');
    const hint = locate(phrase, true);
    assert.equal(hint.uncertain, true);
    assert.equal(hint.city, 'Berazategui');
    assert.equal(confirmPlace(phrase, hint), 'Quiero reformar mi cocina en Berazategui y empezar en marzo');
  }
  assert.equal(locate('En mera satélite', true).only, true);
  assert.equal(locate('Soy de Berazategui').only, true);
  assert.equal(locate('Quiero pintar en Berazategui').only, false);
  assert.equal(locate('en kilmes', true).city, 'Quilmes');
});
test('La confirmación respeta negaciones simples y evita elegir entre dos localidades', () => {
  for (const phrase of [
    'no es en Berazategui',
    'no en vera satélite',
    'Quilmes o Bernal',
    'cásate',
    'una antena satélite',
  ])
    assert.equal(locate(phrase, true), null);
  assert.equal(locate('No en Quilmes, en Hudson', true).city, 'Hudson');
});
test('Una reforma con varias tareas conserva el alcance y el plazo', () => {
  const story =
    'Quiero reformar la cocina en Berazategui. También quiero pintar las paredes y cambiar el piso. Me gustaría empezar en marzo.';
  const summary = lead({ ...draft, ...interpret(story), text: story }, 'diagnostico');
  assert.equal(summary.category, 'reformar');
  assert.equal(summary.locality, 'Berazategui');
  assert.ok(summary.message.includes(story));
  assert.equal(interpret('Reformas generales').service.title, 'Reformas generales');
  assert.equal(interpret('Reformar y tirar una pared').service.title, 'Reforma estructural');
  assert.throws(() => lead({ ...draft, text: 'a'.repeat(2001) }, 'diagnostico'), /acortalo/);
});
test('WhatsApp argentino, área variable y un solo canal en lead.v1', () => {
  const mobile = { ...draft, channel: 'whatsapp', prefix: '+549' };
  const contact = (phone, fields = {}) =>
    toLeadRequest(lead({ ...mobile, phone, ...fields }, 'diagnostico'), randomUUID()).contact;
  for (const raw of [
    '11 0000 0000',
    '+54 11 0000 0000',
    '54 9 11 0000 0000',
    '+54 9 11 0000 0000',
    '(011) 15-0000-0000',
    '11 15 0000 0000',
  ]) {
    assert.deepEqual(contact(raw), { name: 'Prueba', channel: 'whatsapp', phone: '+5491100000000' });
  }
  assert.equal(contact('221 000 0000').phone, '+5492210000000');
  assert.equal(contact('(0221) 15 000-0000').phone, '+5492210000000');
  assert.equal(contact('02223 15 000000').phone, '+5492223000000');
  for (const raw of [
    '',
    '+54 9',
    '+54 9 11',
    '11a00000000',
    '00000000',
    '15 0000 0000',
    '11 0000 000',
    '221 000 000',
    '11 0000 00000',
    '+5495491100000000',
    '+598 00000000',
    '9990000000',
  ]) {
    assert.throws(() => contact(raw), /10 dígitos/);
  }
  assert.deepEqual(contact('11 0000 0000', { channel: 'email' }), {
    name: 'Prueba',
    channel: 'email',
    email: draft.email,
  });
  assert.equal(contact('00000000', { prefix: '+598' }).phone, '+59800000000');
  assert.equal(contact('+34 600000000', { prefix: '+', customPrefix: '+34' }).phone, '+34600000000');
  assert.throws(() => contact('', { prefix: '+598' }));
  assert.throws(() => contact('11 0000 0000', { prefix: '+', customPrefix: '+54' }));
});

test('Zona de obra, subzona, alternativas y correcciones', () => {
  assert.equal(services.length, 8);
  assert.equal(interpret('Quiero cambiar el piso en Quilmes Centro').locality, 'Quilmes Centro');
  const place = locate('Vivo en Bernal pero la obra es en Hudson');
  assert.equal(place.city, 'Hudson');
  assert.equal(place.only, true);
  assert.equal(locate('La obra es en Bernal o en Hudson'), null);
  assert.equal(locate('Vivo en Bernal pero la obra es en Verazategui', true).uncertain, true);
  assert.equal(locate('Soy de Quilmes, de Hudson, de Bernal'), null);
  assert.equal(locate('Pintar en Quilmes, perdón, en City Bell').city, 'City Bell');
  for (const doubtful of ['Verazategui', 'vera satellite']) {
    assert.equal(locate(doubtful), null);
    assert.equal(locate(doubtful, true).uncertain, true);
  }
  const ruta = {
    ...draft,
    locality: 'Ruta 2',
    reference: 'km 40',
    measurements: '3 × 4 m',
    room: 'Cocina',
    text: '',
    scope: 'Necesitan reparación',
  };
  const { project } = toLeadRequest(lead(ruta, 'diagnostico'), randomUUID());
  assert.equal(project.locality, 'Ruta 2 · km 40');
  assert.equal(project.zone, null);
  assert.equal(project.room, 'Cocina');
  assert.deepEqual(project.measurements, { declared: '3 × 4 m' });
  assert.doesNotMatch(project.description, /12|m²/);
  assert.equal(lead({ ...ruta, locality: 'Bernal' }).locality, 'Bernal');
});

test('Planificación declarada en texto o dictado, sin conversión ni frases de cierre', () => {
  for (const [phrase, expected] of [
    ['Tengo hasta USD 3.500', { kind: 'limit', currency: 'USD', amount: '3.500' }],
    ['unos 1.500.000 pesos', { kind: 'approximate', currency: 'ARS', amount: '1.500.000' }],
    ['dispongo de ARS 900.000', { kind: 'defined', currency: 'ARS', amount: '900.000' }],
    ['inversión de U$S 7.200', { kind: 'defined', currency: 'USD', amount: '7.200' }],
    ['entre USD 3.000 y USD 5.000', { kind: 'range', currency: 'USD', amount: '3.000 y 5.000' }],
    ['entre tres y cinco millones', { kind: 'range', amount: 'tres y cinco millones' }],
    [
      'dos millones quinientos mil pesos',
      { kind: 'defined', amount: 'dos millones quinientos mil', currency: 'ARS' },
    ],
    ['treinta y cinco mil dólares', { kind: 'defined', currency: 'USD', amount: 'treinta y cinco mil' }],
    ['un millón de pesos', { kind: 'defined', currency: 'ARS', amount: 'un millón' }],
    ['Tengo 5000 dólares y 3 dormitorios', { kind: 'defined', currency: 'USD', amount: '5000' }],
    ['no tengo presupuesto definido', { kind: 'guidance' }],
    ['lo quiero hacer por etapas', { kind: 'stages' }],
    ['prefiero hablar con un asesor', { kind: 'advisor' }],
  ])
    assert.deepEqual(readPlanning(phrase).investment, expected, phrase);
  for (const phrase of [
    'Quiero un presupuesto de una reforma en Bernal',
    'Cocina 3 x 4, Ruta 2 km 42',
    'Terminar en marzo',
    'Me cotizaron USD 4.000',
    'el mes que viene tengo que terminar la obra',
  ])
    assert.deepEqual(readPlanning(phrase), {}, phrase);
  for (const detail of [
    'en marzo',
    'en el mes de abril',
    'en un plazo de 3 meses',
    'en dos meses',
    'el 15 de mayo de 2027',
    'la semana que viene',
  ])
    assert.deepEqual(readPlanning('empezar ' + detail).start, { kind: 'specific', detail });
  assert.deepEqual(readPlanning('empezar en abril y terminar en mayo').start, {
    kind: 'specific',
    detail: 'en abril',
  });
  assert.equal(readPlanning('lo antes posible').start.kind, 'asap');
  assert.equal(readPlanning('sin fecha').start.kind, 'flexible');
});

test('Planificación sin requisitos, sin cambiar precio, campaña, alcance, contacto ni consentimiento', () => {
  const key = randomUUID();
  const request = (changes) => toLeadRequest(lead({ ...draft, ...changes }, 'diagnostico'), key);
  const original = request({});
  assert.equal('planning' in original.project, false);
  for (const kind of Object.keys(investmentOptions)) {
    for (const window of Object.keys(startOptions)) {
      for (const currency of ['ARS', 'USD']) {
        const investment = { kind, ...(monetary(kind) ? { currency, amount: '2.400' } : {}) };
        const start = { kind: window, ...(window === 'specific' ? { detail: 'en mayo' } : {}) };
        const r = request({ planningEdits: { investment, start } });
        assert.deepEqual(r.project.planning, { investment, start });
        delete r.project.planning;
        assert.deepEqual(r, original);
      }
    }
  }
  const edit = { text: text + ' en junio con USD 4000', scope: 'mejor en julio' };
  assert.equal(request(edit).project.planning.start.detail, 'en julio');
  assert.deepEqual(request({ ...edit, planningEdits: { investment: null } }).project.planning, {
    start: { kind: 'specific', detail: 'en julio' },
  });
  assert.equal(
    request({ ...edit, planningEdits: { investment: null, start: null } }).project.planning,
    undefined,
  );
  const incomplete = {
    investment: { kind: 'defined', amount: '  ' },
    start: { kind: 'specific', detail: '' },
  };
  assert.deepEqual(request({ planningEdits: incomplete }).project.planning, {
    investment: { kind: 'defined' },
    start: { kind: 'specific' },
  });
  assert.equal(
    request({ zonePlan: readPlanning('En Bernal, quiero empezar en junio') }).project.planning.start.detail,
    'en junio',
  );
});

test('Preferencia opcional de pago en ambos recorridos, sin precios ni órdenes', () => {
  for (const [phrase, payment] of [
    ['en efectivo','cash'],['por transferencia bancaria','transfer'],['con tarjeta de débito','debit'],
    ['con tarjeta de crédito','credit'],['con tarjeta de crédito sin cuotas','credit'],
    ['parte por transferencia y el resto con tarjeta','mixed'],['con tarjeta en tres cuotas','installments'],
    ['una parte en efectivo y el resto con tarjeta de crédito','mixed'],['pago combinado','mixed'],
    ['quiero conocer las alternativas de financiación','financing'],['prefiero hablar del pago con un asesor','advisor']
  ]) {
    const request = toLeadRequest(lead({...draft,text:text+' '+phrase}, 'diagnostico'),randomUUID());
    assert.deepEqual(request.project.planning,{payment},phrase);
    assert.equal(request.intent,'cotizacion');
    assert.equal(request.price,undefined);
    assert.equal(readPlanning(phrase).payment,payment);
    assert.deepEqual(lead({...draft,planningEdits:{payment}},'diagnostico').planning,{payment});
  }
  assert.equal(readPlanning('no quiero pagar en efectivo').payment,undefined);
  assert.equal(readPlanning('una parte de la cocina y otra parte del living').payment,undefined);
  assert.equal(readPlanning('no quiero pago combinado').payment,undefined);
  assert.equal(readPlanning('efectivo o transferencia').payment,undefined);
  assert.equal(lead({...draft,scope:'pagar con tarjeta de débito',planningEdits:{payment:null}},'diagnostico').planning,undefined);
});
