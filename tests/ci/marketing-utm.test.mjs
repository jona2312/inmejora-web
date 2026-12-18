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
  globalThis.localStorage = {getItem: () => 'all'};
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
  } finally { delete globalThis.location; delete globalThis.localStorage; }
});

test('V4 · consent, reload, replacement, expiry, invalid storage and revocation', async () => {
  let choice = 'essential', stored = null;
  const url = '?utm_source=ig&utm_medium=paid_social&utm_campaign=patios&utm_content=video&fbclid=ignore';
  globalThis.location = {search:url};
  globalThis.localStorage = {getItem:()=>choice};
  globalThis.sessionStorage = {
    setItem:(_,v)=>{stored=v;}, getItem:()=>stored, removeItem:()=>{stored=null;}
  };
  const source = api => api.toLeadRequest({intent:'cotizacion',campaign:'diagnostico/facebook/otra',locality:'Hudson',message:'QA',name:'QA',email:'qa@example.invalid'},'qa').source;
  const reload = key => import('../../src/lib/projectCoreClient.js?' + key);
  try {
    const first = await reload('essential');
    assert.equal(source(first).utm, undefined);
    assert.equal(source(first).campaign, 'diagnostico');
    assert.equal(stored, null);
    choice = 'all';
    first.captureLanding();
    assert.equal(source(first).campaign,'diagnostico/instagram/patios');
    assert.ok(!stored.includes('fbclid'));
    globalThis.location.search = '';
    const next = await reload('reload');
    assert.deepEqual(source(next).utm, validatedUtm(url));
    globalThis.location.search = '?utm_source=facebook';
    const fresh = await reload('new');
    assert.deepEqual(source(fresh).utm, {utm_source:'facebook'});
    globalThis.location.search = '';
    const valid = JSON.parse(stored);
    stored = JSON.stringify({...valid,at:Date.now()-1800001});
    assert.equal(source(await reload('expired')).utm,undefined);
    stored = JSON.stringify({...valid,tags:{utm_source:'ig',utm_campaign:'a@b'}});
    assert.equal(source(await reload('tamper')).utm,undefined);
    choice = 'essential';
    assert.equal(source(fresh).utm,undefined);
    assert.equal(stored,null);
    choice = 'all';
    assert.equal(source(fresh).utm,undefined);
    globalThis.localStorage.getItem=()=>{throw Error('blocked');};
    globalThis.location.search=url;
    assert.equal(source(await reload('blocked')).utm,undefined);
  } finally {delete globalThis.location; delete globalThis.localStorage; delete globalThis.sessionStorage;}
});
