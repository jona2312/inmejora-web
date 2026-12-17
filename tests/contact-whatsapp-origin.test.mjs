import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const BUSINESS = '5491139066429';
const contact = await import(pathToFileURL(path.join(root, 'src/config/contact.js')).href);

function textOf(url) {
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, `https://wa.me/${BUSINESS}`);
  return parsed.searchParams.get('text');
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(js|jsx)$/.test(name)) acc.push(full);
  }
  return acc;
}

test('each page maps to the business origin Jona asked to distinguish', () => {
  const cases = {
    '/': 'home', '/presupuesto': 'presupuesto', '/portal/cotizaciones': 'presupuesto',
    '/cotizador': 'cotizador', '/portal/renders': 'renderista', '/portal/renders/12/edit': 'renderista',
    '/catalogo/colores': 'catalogo', '/contacto': 'contacto', '/precios': 'planes', '/planes': 'planes',
    '/portal/planes': 'planes', '/servicios': 'servicios', '/proyectos': 'proyectos',
    '/proveedores/registro': 'proveedores', '/checkout/error': 'pagos', '/portal/perfil': 'portal',
    '/nosotros': 'otro', '/presupuestos-falsos': 'otro',
  };
  for (const [page, origin] of Object.entries(cases)) assert.equal(contact.originFromPath(page), origin, page);
});

test('every link carries the origin line and still goes only to the business number', () => {
  const text = textOf(contact.whatsappUrl('Hola, quiero un presupuesto', { origin: 'presupuesto', point: 'Formulario de presupuesto', path: '/presupuesto' }));
  assert.equal(text, 'Hola, quiero un presupuesto\n\n(Origen: web inmejora.com · Presupuestos · Formulario de presupuesto · página /presupuesto · ref WEB-PRESUPUESTO)');
  const empty = textOf(contact.whatsappUrl(undefined, { path: '/catalogo' }));
  assert.match(empty, /^Hola INMEJORA, quiero hacer una consulta\.\n\n\(Origen: web inmejora\.com · Catálogo · página \/catalogo · ref WEB-CATALOGO\)$/);
});

test('an unknown origin falls back to the page, and the point cannot break the line', () => {
  const text = textOf(contact.whatsappUrl('x', { origin: 'inventado', point: 'a · b (c)\nd', path: '/planes' }));
  assert.match(text, /· Planes · a\s+b\s+c\s+d · página \/planes · ref WEB-PLANES\)$/);
});

test('the CRM parser reads back origin, point and page', () => {
  for (const origin of Object.keys(contact.WHATSAPP_ORIGINS)) {
    const text = textOf(contact.whatsappUrl('Hola', { origin, point: 'Botón flotante', path: '/servicios' }));
    assert.deepEqual(contact.parseWhatsappOrigin(text), {
      channel: 'web', origin, origin_label: contact.WHATSAPP_ORIGINS[origin], point: 'Botón flotante', page: '/servicios',
    });
  }
  const noPoint = contact.parseWhatsappOrigin(textOf(contact.whatsappUrl('Hola', { path: '/' })));
  assert.deepEqual(noPoint, { channel: 'web', origin: 'home', origin_label: 'Página principal', point: null, page: '/' });
});

test('the parser rejects messages without a valid origin line', () => {
  for (const text of ['', 'Hola', '(Origen: otra web · Planes · ref WEB-PLANES)', '(Origen: web inmejora.com · Planes · ref WEB-NOEXISTE)',
    '(Origen: web inmejora.com · Planes · ref WEB-PLANES) y sigo escribiendo']) {
    assert.equal(contact.parseWhatsappOrigin(text), null, text);
  }
});

test('analytics never blocks the chat and reports no personal data', () => {
  assert.deepEqual(contact.trackWhatsappClick({ origin: 'planes', point: 'Plan Mi Proyecto', path: '/precios' }),
    { origin: 'planes', point: 'Plan Mi Proyecto', page: '/precios' });
});

test('no component builds a WhatsApp link on its own', () => {
  const offenders = [];
  for (const file of walk(path.join(root, 'src'))) {
    if (file.endsWith(path.join('config', 'contact.js'))) continue;
    const source = readFileSync(file, 'utf8');
    if (/wa\.me|api\.whatsapp\.com|buildWhatsappUrl|resolveCommercialWhatsapp/.test(source)) offenders.push(path.relative(root, file));
  }
  assert.deepEqual(offenders, []);
});
