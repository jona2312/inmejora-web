import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const BUSINESS = '5491139066429';
const excludedPhone = /(?<![\w.])(?:\d[ -]?){4,11}0611(?![\w.])/;

const contact = await import(pathToFileURL(path.join(root, 'src/config/contact.js')).href);

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === '.git' || name === 'tests') continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else if (/\.(js|jsx|ts|tsx|html|css|mjs|cjs)$/.test(name)) acc.push(full);
  }
  return acc;
}

test('default commercial destination is the business number ending in 6429', () => {
  assert.equal(contact.BUSINESS_WHATSAPP_NUMBER, BUSINESS);
  assert.equal(contact.resolveCommercialWhatsapp(undefined), BUSINESS);
  assert.equal(contact.resolveCommercialWhatsapp(''), BUSINESS);
  assert.equal(contact.buildWhatsappUrl(), `https://wa.me/${BUSINESS}`);
  assert.equal(contact.buildWhatsappUrl('Hola INMEJORA'), `https://wa.me/${BUSINESS}?text=${encodeURIComponent('Hola INMEJORA')}`);
  assert.equal(contact.phoneTelHref(), `tel:+${BUSINESS}`);
  assert.equal(contact.formatPhone(), '+54 9 11 3906-6429');
  assert.equal(contact.phoneDisplay(), '+54 9 11 3906-6429');
});

test('personal suffix 0611 is rejected and never used as a destination', () => {
  for (const value of ['0'.repeat(6) + '0611', '+00 (000) 000-0611', '0'.repeat(11) + '0611']) {
    assert.equal(contact.validCommercialWhatsapp(value), '');
    assert.equal(contact.resolveCommercialWhatsapp(value), BUSINESS);
    assert.equal(contact.buildWhatsappUrl('hola', value), `https://wa.me/${BUSINESS}?text=${encodeURIComponent('hola')}`);
    assert.equal(contact.phoneTelHref(value), `tel:+${BUSINESS}`);
  }
});

test('only the approved commercial destination is accepted', () => {
  assert.equal(contact.validCommercialWhatsapp('+54 9 11 3906-6429'), BUSINESS);
  assert.equal(contact.resolveCommercialWhatsapp('5491199998888'), BUSINESS);
  assert.equal(contact.phoneDisplay('5491199998888'), contact.formatPhone(BUSINESS));
  assert.equal(contact.buildWhatsappUrl('', '5491199998888'), 'https://wa.me/' + BUSINESS);
});

test('source, HTML and env samples do not contain the personal number', () => {
  const files = walk(path.join(root, 'src')).concat(
    path.join(root, 'index.html'),
    path.join(root, 'Dockerfile'),
    path.join(root, '.env.example'),
  ).filter((f) => {
    try { statSync(f); return true; } catch { return false; }
  });
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (excludedPhone.test(text)) {
      hits.push(path.relative(root, file));
    }
  }
  assert.deepEqual(hits, [], `personal number still present in: ${hits.join(', ')}`);
});

test('index.html structured data already lists the business telephone', () => {
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /"telephone":\s*"\+54-9-11-3906-6429"/);
  assert.ok(!excludedPhone.test(html));
});

test('call sites import the shared contact helper instead of hard-coding wa.me digits', () => {
  const files = walk(path.join(root, 'src'));
  const hardcoded = [];
  for (const file of files) {
    if (file.endsWith(`${path.sep}config${path.sep}contact.js`)) continue;
    const text = readFileSync(file, 'utf8');
    if (/wa\.me\/\d+|tel:\+\d{8,}/.test(text)) hardcoded.push(path.relative(root, file));
  }
  assert.deepEqual(hardcoded, [], `hard-coded wa.me/tel links in: ${hardcoded.join(', ')}`);
});
