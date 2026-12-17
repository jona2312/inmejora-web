// Run after build:ci, build:controlled and diagnostico-voz.py. No server or microphone needed.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { launchOptions } from '../../tests/browser/isolation.mjs';

const [html, folder, audio] = process.argv.slice(2);
const demoURL = pathToFileURL(html).href;
const site = 'https://diagnostico.invalid';
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch(launchOptions);

async function check(width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    isMobile: width === 390,
    hasTouch: width === 390,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(6500);
  const errors = [],
    leads = [],
    photos = [],
    outbound = [];
  let build = '';
  const receipt = {
    schema_version: 'intake-result.v1',
    status: 'received',
    user_id: null,
    client_id: randomUUID(),
    project_id: randomUUID(),
    conversation_id: randomUUID(),
    lead_id: randomUUID(),
    project_state: 'submitted',
    revision: 1,
    next_action: 'await_operator',
  };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (!build && /^(http|ws)/.test(r.url())) outbound.push(r.url());
  });
  await page.routeWebSocket('**/*', (socket) => {
    errors.push('WebSocket');
    socket.close();
  });
  await page.route('**/*', (route) => {
    const req = route.request();
    const { origin, pathname } = new URL(req.url());
    if (req.url() === demoURL) return route.continue();
    if (!build || origin !== site) return route.abort();
    if (pathname === '/') return route.fulfill({ path: join(build, 'index.html') });
    if (pathname.startsWith('/assets/')) return route.fulfill({ path: join(build, pathname) });
    if (pathname === '/api/v1/intakes/current')
      return route.fulfill({ json: { csrf_token: 'x'.repeat(64), receipt: null } });
    if (pathname === '/api/v1/leads') {
      leads.push(req.postDataJSON());
      if (leads.length === 1) return route.abort();
      return route.fulfill({ json: leads.length === 2 ? { status: 'received' } : receipt });
    }
    if (pathname === '/api/v1/projects/' + receipt.project_id)
      return route.fulfill({
        json: {
          project: { id: receipt.project_id, core_state: 'submitted' },
          conversation: { id: receipt.conversation_id, project_id: receipt.project_id },
        },
      });
    if (pathname.endsWith('/web-photos')) {
      photos.push(req.postDataJSON());
      return photos.length === 1
        ? route.abort()
        : route.fulfill({ json: { status: 'stored', id: randomUUID() } });
    }
    if (req.method() !== 'GET') errors.push(req.method() + ' ' + pathname);
    return route.abort();
  });
  await page.addInitScript(() => {
    globalThis.plays = 0;
    const play = globalThis.HTMLMediaElement.prototype.play;
    globalThis.HTMLMediaElement.prototype.play = function () {
      globalThis.plays++;
      globalThis.clip = this;
      return play.call(this);
    };
    if (globalThis.navigator.mediaDevices)
      globalThis.navigator.mediaDevices.getUserMedia = async () => {
        throw new globalThis.DOMException('Fixture', 'NotAllowedError');
      };
    globalThis.SpeechRecognition = globalThis.webkitSpeechRecognition = undefined;
  });
  const button = (name) => page.getByRole('button', { name });
  const click = (name) => button(name).click();
  const summary = page.locator('.dx-summary');
  const idea = page.getByLabel('Tu idea', { exact: true });
  const phone = page.getByLabel('WhatsApp', { exact: true });
  const consent = page.locator('.dx-check input');
  const heading = page.locator('.dx h1');
  const ask = async (text) => {
    await idea.fill(text);
    await click('Continuar');
  };
  const shot = async (name) => {
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: join(folder, width + '-' + name + '.png'), fullPage: !build });
  };
  const begin = async () => {
    await page.goto(demoURL);
    await click('Hablar con la asistente');
  };
  const checkWelcome = async () => {
    await expect(page.locator('.dx')).toContainText('Hola, soy la asistente virtual de INMEJORA. Contame, ¿qué te gustaría cambiar?');
    await expect.poll(() => page.evaluate(() => globalThis.clip?.currentTime)).toBeGreaterThan(0);
    const duration = await page.evaluate(() => globalThis.clip.duration);
    assert.ok(Math.abs(duration - 4.932) < 0.01, 'Se esperaba la bienvenida breve de Daniela');
    assert.equal(await page.evaluate(() => globalThis.plays), 1);
  };
  const guided = async () => {
    await click('Comenzar diagnóstico');
    await shot('13-servicios');
    await click('Pintura');
    await expect(heading).toHaveText('¿Cómo están las superficies?');
    await click('Necesitan reparación');
    await expect(heading).toHaveText('¿En qué zona sería el trabajo?');
    await click('Bernal');
  };
  const details = page.locator('.dx summary');
  const name = page.getByPlaceholder('Tu nombre');
  const preview = 'Ver pedido de prueba';
  await page.goto(demoURL);
  await expect(button('Hablar con la asistente')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.dx-plan')).toBeVisible();
  await expect(button('Comenzar diagnóstico')).toBeInViewport({ ratio: 1 });
  await shot('01-inicio');
  await guided();
  await details.click();
  await page.getByPlaceholder('Ej. Cocina').fill('Cocina');
  await page.getByPlaceholder('Ej. 3 × 4 m').fill('3 × 4 m');
  await shot('02-zona');
  await click('Revisar pedido');
  await expect(consent).not.toBeChecked();
  await name.fill('Prueba');
  await phone.fill('11 000');
  await click(preview);
  await expect(page.getByRole('alert')).toContainText('10 dígitos');
  for (const raw of ['11 0000 0000', '+54 11 0000 0000', '54 9 11 0000 0000', '+54 9 11 0000 0000']) {
    await phone.fill(raw);
    assert.equal((await phone.inputValue()).replaceAll(' ', ''), '1100000000');
  }
  await consent.check();
  await shot('03-resumen');
  await click(preview);
  await expect(heading).toHaveText('Simulación. No se envió ningún pedido');
  for (const part of ['Necesitan reparación', 'Bernal', 'Cocina', '3 × 4 m'])
    await expect(summary).toContainText(part);
  await expect(page.locator('.dx-shell')).toContainText('+5491100000000');
  assert.equal(await page.evaluate(() => globalThis.plays), 0);
  await shot('04-simulacion');
  await click('Probar otra vez');
  await guided();
  await click('Revisar pedido');
  await name.fill('Prueba');
  await phone.fill('11 0000 0000');
  await click('Usar correo');
  await page.getByLabel('Correo electrónico').fill('qa@example.invalid');
  await consent.check();
  await click(preview);
  await expect(heading).toContainText('Simulación');
  await expect(page.locator('.dx-shell')).not.toContainText('+549');
  console.log(width, 'guiado, opcionales, autorización, silencio y ambos canales OK');

  const investment = page.getByLabel('Inversión estimada');
  const startWindow = page.getByLabel('Inicio estimado de obra');
  const currency = page.getByLabel('Moneda');
  await click('Probar otra vez');
  await guided();
  await click('Revisar pedido');
  await expect(investment).toHaveValue('');
  await expect(startWindow).toHaveValue('');
  await investment.selectOption('range');
  await currency.selectOption('ARS');
  await page.getByLabel('Rango', { exact: true }).fill('1.500.000 a 2.000.000');
  await startWindow.selectOption('one_to_three');
  await expect(summary).toContainText('ARS · 1.500.000 a 2.000.000');
  await expect(summary).toContainText('En 1 a 3 meses');
  const payment=page.getByLabel('¿Cómo te gustaría pagar tu proyecto?');
  await expect(payment).toHaveValue('');
  await payment.selectOption('mixed');
  await expect(summary).toContainText('Preferencia de pago · Pago combinado');
  const [projectBox, contactBox] = await Promise.all(
    ['.dx-project', '.dx-customer'].map((selector) => page.locator(selector).boundingBox()),
  );
  if (width === 390) expect(contactBox.y).toBeGreaterThanOrEqual(projectBox.y + projectBox.height);
  else expect(contactBox.x).toBeGreaterThanOrEqual(projectBox.x + projectBox.width);
  await shot('11-plan');
  await investment.selectOption('stages');
  await expect(currency).toHaveCount(0);
  await expect(summary).not.toContainText('1.500.000');
  await investment.selectOption('approximate');
  await currency.selectOption('USD');
  await name.fill('Prueba');
  await phone.fill('11 0000 0000');
  await consent.check();
  await click(preview);
  await expect(heading).toContainText('Simulación');
  await expect(summary).toContainText('USD');
  await click('Probar otra vez');
  await click('Hablar con la asistente');
  await ask('Tengo USD 4.500 y quiero empezar en abril, quiero pagar con tarjeta de crédito en cuotas');
  await expect(heading).toHaveText('¿Qué te gustaría mejorar primero?');
  await ask('Quiero pintar la cocina en Bernal');
  await expect(investment).toHaveCount(0);
  await expect(startWindow).toHaveCount(0);
  await expect(summary).toContainText('USD · 4.500');
  await expect(summary).toContainText('Inicio estimado · en abril');
  await expect(payment).toHaveCount(0);
  await expect(summary).toContainText('Preferencia de pago · Tarjeta de crédito en cuotas');
  await shot('12-conversacion');
  await click('Editar forma de pago');
  await payment.selectOption('transfer');
  await click('Editar inversión');
  await investment.selectOption('advisor');
  await click('Corregir lo que dije');
  await ask('Quiero pintar la cocina en Bernal, con USD 4.500, en mayo');
  await expect(summary).toContainText('Prefiero hablar con un asesor');
  await expect(summary).toContainText('Inicio estimado · en mayo');
  await expect(summary).toContainText('Preferencia de pago · Transferencia bancaria');
  await click('Editar inicio de obra');
  await startWindow.selectOption('');
  await expect(summary).not.toContainText('Inicio estimado');
  await begin();
  await idea.fill('Tengo cinco mil dólares para arreglar la cocina en Hudson');
  await click('Prefiero elegir opciones');
  await click('Mantenimiento');
  await click('Revisión general');
  await expect(summary).toContainText('USD · cinco mil');
  await expect(investment).toHaveCount(0);
  await expect(startWindow).toHaveValue('');
  console.log(width, 'planificación opcional, cambio de modo, correcciones y reinicio OK');

  await begin();
  await checkWelcome();
  await shot('10-bienvenida');
  await ask('Hola');
  await expect(idea).toBeVisible();
  await ask('Soy de Berazategui');
  await expect(heading).toHaveText('¿Qué te gustaría mejorar primero?');
  await ask('Quiero pintar la cocina');
  await expect(summary).toContainText('Berazategui');
  await click('Atrás');
  await click('Prefiero elegir opciones');
  await click('Pintura');
  await click('En buen estado');
  await expect(summary).toContainText('Berazategui');
  await begin();
  await ask('Quiero cambiar el piso en Quilmes Centro');
  await expect(summary.locator('strong').last()).toHaveText('Quilmes Centro');
  await begin();
  await ask('Soy de Quilmes, de Hudson, de Bernal');
  await click('Hudson');
  await expect(idea).toBeVisible();
  await ask('Quiero pintar');
  await expect(summary).toContainText('Hudson');
  await begin();
  await ask('Verazategui');
  await expect(heading).toHaveText('¿Es en Berazategui?');
  await click('Cambiar zona');
  await click('City Bell');
  await ask('Quiero pintar');
  await expect(summary).toContainText('City Bell');
  await expect(summary).not.toContainText('Berazategui');
  await begin();
  await ask('Vivo en Bernal pero la obra es en Hudson');
  await expect(idea).toBeVisible();
  await ask('Reformas generales');
  await expect(summary).toContainText('Hudson');
  await begin();
  await ask('Quiero pintar en Bernal');
  await click('Lugar y fotos');
  await click('Otra zona');
  await page.getByPlaceholder('Ej. Quilmes Centro').fill('Tolosa');
  await click('Revisar pedido');
  await click('Corregir lo que dije');
  await ask('Quiero pintar en Bernal en abril');
  await expect(summary.locator('strong').last()).toHaveText('Tolosa');
  await click('Corregir lo que dije');
  await ask('Quiero pintar en Bernal, perdón, en Hudson');
  await expect(summary.locator('strong').last()).toHaveText('Hudson');
  await begin();
  await ask('Reformas generales');
  await expect(page.locator('.dx')).toContainText('¿Qué parte te gustaría renovar primero?');
  await page.getByLabel('Detalle del trabajo').fill('Cocina');
  await click('Continuar');
  await click('Ruta 2');
  await page.getByPlaceholder('Ej. km 42').fill('km 40');
  await click('Revisar pedido');
  await details.click();
  await page.getByPlaceholder('Ej. Cocina').fill('Comedor');
  await expect(summary).toContainText('Ruta 2 · km 40 · Comedor');
  console.log(width, 'conversación, cambios de modo, elección y corrección de zona OK');

  if (audio && width === 390) {
    await begin();
    await expect.poll(() => page.evaluate(() => globalThis.clip?.currentTime)).toBeGreaterThan(0);
    await click('Dictar');
    assert.equal(await page.evaluate(() => globalThis.clip.paused), true);
    await expect(page.getByRole('status')).toContainText('bloqueó', { timeout: 45000 });
    await page.locator('input[accept="audio/*"]').setInputFiles(audio);
    await expect(heading).toHaveText('¿Es en Berazategui?', { timeout: 60000 });
    console.log('Vosk original', await page.locator('.dx-bubble').innerText());
    await shot('05-confirmacion');
    await click('Sí, en Berazategui');
    for (const part of ['reformar la cocina', 'pintar las paredes y cambiar el piso', 'empezar en marzo'])
      await expect(summary).toContainText(part);
    console.log('Vosk', await summary.innerText());
    await expect(summary).toContainText('Inicio estimado · en marzo');
    await expect(startWindow).toHaveCount(0);
    await shot('06-dictado');
    await click('Corregir lo que dije');
    await ask((await idea.inputValue()) + ' de tarde');
    await expect(summary).toContainText('marzo de tarde');
  }
  assert.deepEqual(outbound, []);
  build = 'dist';
  await page.goto(site);
  await expect(page.locator('#hero-title')).toContainText('Reformas y terminaciones en Hudson');
  await expect(heading).toHaveCount(0);
  await shot('07-ordinaria');
  build = 'dist-controlled';
  await page.reload();
  await expect(button('Comenzar diagnóstico')).toBeVisible();
  await expect(button('Solo esenciales')).toBeVisible();
  await button('Hablar con la asistente').click({ trial: true });
  await shot('08-controlada');
  await click('Solo esenciales');
  await click('Hablar con la asistente');
  await checkWelcome();
  await expect(button('Dictar')).toHaveCount(0);
  await expect(page.locator('.dx')).toContainText('micrófono del teclado');
  await ask('Soy de Bernal');
  await page.evaluate(() => {
    globalThis.SpeechRecognition = class {
      start() {
        this.onstart();
        globalThis.rec = this;
      }
      stop() {
        this.onend();
      }
    };
  });
  await idea.fill(' ');
  await click('Dictar');
  await page.evaluate(() => {
    const rec = globalThis.rec;
    const results = [];
    for (const transcript of [
      'Quiero reformar la cocina',
      'pintar las paredes y cambiar el piso',
      'empezar en marzo',
    ]) {
      results.push({ 0: { transcript }, isFinal: true });
      rec.onresult({ results });
    }
  });
  await click('Detener');
  await expect(summary).toContainText('empezar en marzo');
  await expect(summary).toContainText('Bernal');
  await name.fill('Prueba');
  await expect(startWindow).toHaveCount(0);
  await investment.selectOption('limit');
  await currency.selectOption('USD');
  await page.getByLabel('Monto', { exact: true }).fill('2.500');
  await payment.selectOption('financing');
  await phone.fill('221 000 0000');
  await consent.check();
  await details.click();
  await page.getByLabel('Fotos privadas', { exact: true }).setInputFiles({
    name: 'test.png',
    mimeType: 'image/png',
    buffer: await heading.screenshot(),
  });
  await expect(summary).toContainText('Fotos seleccionadas');
  assert.equal(leads.length, 0);
  await button('Pedir cotización').evaluate((el) => {
    el.click();
    el.click();
  });
  await expect(heading).toHaveText('Falta confirmar la recepción');
  assert.equal(leads.length, 1);
  await click('Reintentar');
  await expect(heading).toHaveText('Falta confirmar la recepción');
  await click('Reintentar');
  await expect(heading).toContainText('Faltan fotos');
  await click('Reintentar');
  await expect(heading).toHaveText('Recibimos tu pedido');
  assert.equal(leads.length, 3);
  assert.deepEqual(leads[0].contact, { channel: 'whatsapp', name: 'Prueba', phone: '+5492210000000' });
  assert.deepEqual(leads[0].project.planning, {
    payment:'financing',
    investment: { kind: 'limit', currency: 'USD', amount: '2.500' },
    start: { kind: 'specific', detail: 'en marzo' },
  });
  assert.ok(!leads[0].project.description.includes('2.500'));
  assert.deepEqual(leads[0], leads[1]);
  assert.deepEqual(leads[1], leads[2]);
  assert.equal(photos.length, 2);
  assert.deepEqual(photos[0], photos[1]);
  assert.deepEqual(errors, []);
  console.log(width, 'portada ordinaria, SpeechRecognition simulado, recibos y reintentos interceptados OK');
  await page.close();
}
try {
  for (const width of [390, 1280]) await check(width);
} finally {
  await browser.close();
}
