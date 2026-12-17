import '../../scripts/ci/offline-guard.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatedUtm } from '../../src/lib/projectCoreClient.js';

test('V4 · only single validated campaign tags, no contact, URL or tracking identifiers', () => {
  assert.deepEqual(validatedUtm('?utm_content=name%40example.invalid&utm_source=unknown&utm_medium=wa&utm_medium=social&utm_campaign=tel12345678&fbclid=x'), {});
  assert.deepEqual(validatedUtm('?utm_source=whatsapp&utm_medium=referral&utm_campaign=Decks&utm_content=Video_2&gclid=x'),
    {utm_source:'whatsapp',utm_medium:'referral',utm_campaign:'Decks',utm_content:'Video_2'});
});

test('V4 · original landing survives a route change for diagnosis and contact', async () => {
  globalThis.location = {search:'?utm_source=ig&utm_medium=paid_social&utm_campaign=patios&utm_content=clip-A'};
  try {
    const {toLeadRequest} = await import('../../src/lib/projectCoreClient.js?first-landing');
    globalThis.location.search = '?utm_source=whatsapp';
    for (const intent of ['cotizacion','asesoria']) {
      const r = toLeadRequest({intent,locality:'Hudson',message:'Consulta QA',name:'QA',email:'qa@example.invalid'}, 'test');
      assert.deepEqual(r.source.utm, {utm_source:'ig',utm_medium:'paid_social',utm_campaign:'patios',utm_content:'clip-A'});
      assert.equal(r.source.channel,'web');
      assert.equal(r.consent.marketing,false);
    }
  } finally { delete globalThis.location; }
});
