import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPresupuestoClient} from '../src/utils/presupuestoApi.js';
import {createPendingStore} from '../src/utils/presupuestoPending.js';

const form = {nombre:'Ensayo ficticio', telefono:'0000000000', tipo_proyecto:'Otro', metraje:11, descripcion:'Consulta sintética sin datos reales'};
const file = () => new File([new Uint8Array([1,2,3])], 'fixture.png', {type:'image/png'});
const sha = value => createHash('sha256').update(value).digest('hex');
function fixture() {
  let intent = null;
  const requests = [], rows = new Map();
  let uploadAttempts = 0, objectWrites = 0;
  const store = {
    read: async () => structuredClone(intent),
    create: async next => {
      if (intent?.rejected && !intent.response) {intent={...structuredClone(next),requestKey:intent.requestKey};return structuredClone(intent);}
      if (intent && intent.fingerprint !== next.fingerprint) throw Error('Solicitud guardada');
      intent ||= structuredClone(next); return structuredClone(intent);
    },
    markRejected: async (key,fingerprint) => {
      assert.equal(intent.requestKey,key);
      if(!intent.response&&intent.fingerprint===fingerprint)intent={...intent,rejected:true};
      return structuredClone(intent);
    },
    saveReceipt: async (key, response, fingerprint) => {
      assert.equal(intent.requestKey,key);
      assert.equal(intent.fingerprint,fingerprint);
      intent = {...intent,response:structuredClone(response)}; return structuredClone(intent);
    },
    clear: async key => {assert.equal(intent.requestKey,key);assert.notEqual(intent.response?.receipt.photoStatus,'pending');intent=null;},
  };
  const transport = async (url, options) => {
    assert.equal(url,'/api/public/presupuestos'); assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error'); assert.equal(options.cache,'no-store');
    const body = JSON.parse(options.body); requests.push(body);
    // Assert the durable boundary at every HTTP call, including the first.
    assert.equal(intent.requestKey,body.requestKey); assert.deepEqual(intent.form,body.form);
    let row = rows.get(body.requestKey);
    if (!row) {
      assert.equal(body.photo,null);
      row = {id:'quote-'+(rows.size+1),photoSaved:!body.expectedPhoto,receipt:{requestId:sha(body.requestKey),receivedAt:'2026-12-12T12:00:00.000Z',status:'received',photoStatus:body.expectedPhoto?'pending':'not_requested'}};
      rows.set(body.requestKey,row);
    }
    if (body.photo) {
      uploadAttempts++;
      assert.deepEqual(body.expectedPhoto,{sha256:sha(Buffer.from([1,2,3])),type:'image/png',size:3});
      assert.equal(body.photo.base64,'AQID');
      if (row.receipt.photoStatus !== 'stored') objectWrites++;
      row.photoSaved=true;row.receipt.photoStatus='stored';
    }
    return Response.json(row);
  };
  const client = override => createPresupuestoClient({store,transport,...override});
  return {store,transport,client,requests,rows,get intent(){return intent;},get uploadAttempts(){return uploadAttempts;},get objectWrites(){return objectWrites;}};
}

test('storage failure or unavailable IndexedDB sends nothing', async()=>{
  let calls=0;
  const client=createPresupuestoClient({store:{create:async()=>{throw Error('disk full');}},transport:async()=>{calls++;}});
  await assert.rejects(client.submit(form,file()),/disk full/);assert.equal(calls,0);
  await assert.rejects(createPendingStore(null).read(),/almacenamiento/);
});

for (const afterCommit of [false,true]) test(`reload after interruption ${afterCommit?'after commit/lost reply':'before send'} retains intent, file and UUID`, async()=>{
  const f=fixture();
  const first=f.client({transport:async(...args)=>{if(afterCommit)await f.transport(...args);throw Error('network interruption');}});
  await assert.rejects(first.submit(form,file()),/confirmar/);
  assert(!f.intent.response);const key=f.intent.requestKey;
  const reopened=f.client();const recovered=await reopened.recover();
  assert.deepEqual(recovered.form,form);assert.deepEqual([...new Uint8Array(await recovered.photo.arrayBuffer())],[1,2,3]);
  const receipt=await reopened.resume();
  assert.equal(receipt.id,'quote-1');assert.equal(receipt.receipt.photoStatus,'stored');
  assert.equal(f.rows.size,1);assert.equal(f.objectWrites,1);assert.equal(f.intent.requestKey,key);
  assert(f.requests.every(r=>r.requestKey===key));
});

test('photo interruption after firm receipt remains pending and resumes after reload',async()=>{
  const f=fixture();const interrupted=f.client({transport:async(url,options)=>{
    if(JSON.parse(options.body).photo)throw Error('photo offline');return f.transport(url,options);
  }});
  const pending=await interrupted.submit(form,file());
  assert.equal(pending.receipt.status,'received');assert.equal(pending.receipt.photoStatus,'pending');assert.equal(pending.photoSaved,false);
  assert(pending.photoError);assert.equal(f.rows.size,1);assert.equal(f.objectWrites,0);
  const done=await f.client().resume();assert.equal(done.id,pending.id);assert.equal(done.receipt.receivedAt,pending.receipt.receivedAt);
  assert.equal(done.receipt.photoStatus,'stored');assert.equal(f.objectWrites,1);
});

test('lost photo response is reconciled by the first POST without reuploading',async()=>{
  const f=fixture();const interrupted=f.client({transport:async(...args)=>{
    const result=await f.transport(...args);if(JSON.parse(args[1].body).photo)throw Error('lost photo receipt');return result;
  }});
  assert.equal((await interrupted.submit(form,file())).receipt.photoStatus,'pending');
  assert.equal((await f.client().resume()).receipt.photoStatus,'stored');
  assert.equal(f.uploadAttempts,1);assert.equal(f.objectWrites,1);assert.equal(f.rows.size,1);
});

test('failure saving the first server receipt reports no success and recovers same committed row',async()=>{
  const f=fixture();const failStore={...f.store,saveReceipt:async()=>{throw Error('receipt transaction aborted');}};
  await assert.rejects(f.client({store:failStore}).submit(form,file()),/transaction aborted/);
  assert.equal(f.rows.size,1);assert.equal(f.objectWrites,0);assert(!f.intent.response);
  assert.equal((await f.client().resume()).id,'quote-1');assert.equal(f.rows.size,1);
});

const mutations={
  'wrong request hash':r=>{r.receipt.requestId='0'.repeat(64);},
  'uncommitted status':r=>{r.receipt.status='queued';},
  'wrong photo status':r=>{r.receipt.photoStatus='not_requested';},
  'contradictory photo flag':r=>{r.photoSaved=true;},
  'invalid timestamp':r=>{r.receipt.receivedAt='yesterday';},
  'impossible calendar date':r=>{r.receipt.receivedAt='2026-02-30T12:00:00.000Z';},
  'missing receipt':r=>{delete r.receipt;},
  'empty id':r=>{r.id='';},
  'oversized id':r=>{r.id='x'.repeat(129);},
};
for(const [name,mutate] of Object.entries(mutations))test('reject tampered response: '+name,async()=>{
  const f=fixture();const client=f.client({transport:async(...args)=>{const r=await(await f.transport(...args)).json();mutate(r);return Response.json(r);}});
  await assert.rejects(client.submit(form,file()),/verificar/);assert(!f.intent.response);assert.equal(f.objectWrites,0);
});

for(const changed of ['id','receivedAt'])test('receipt binding cannot change after reload: '+changed,async()=>{
  const f=fixture();await f.client().submit(form,file());
  const client=f.client({transport:async(...args)=>{const r=await(await f.transport(...args)).json();if(changed==='id')r.id='another-order';else r.receipt.receivedAt='2026-12-13T12:00:00.000Z';return Response.json(r);}});
  await assert.rejects(client.resume(),/verificar/);assert.equal(f.intent.response.id,'quote-1');
});

test('no-photo receipt is true/not_requested; explicit clear enables a new request',async()=>{
  const f=fixture();const c=f.client();const result=await c.submit(form,null);
  assert.equal(result.photoSaved,true);assert.equal(result.receipt.photoStatus,'not_requested');
  assert.equal(f.requests.length,1);assert(!('expectedPhoto' in f.requests[0]));
  const key=f.intent.requestKey;await c.clear(key);await c.submit({...form,metraje:12},null);
  assert.notEqual(f.intent.requestKey,key);assert.equal(f.rows.size,2);
});

test('new form, double click and corrupted persisted photo cannot silently create another request',async()=>{
  const f=fixture();let release;
  const c=f.client({transport:async(...args)=>{await new Promise(resolve=>{release=resolve;});return f.transport(...args);}});
  const first=c.submit(form,null);await assert.rejects(c.submit(form,null),/enviando/);
  while(!release)await new Promise(resolve=>setImmediate(resolve));release();await first;
  await assert.rejects(f.client().submit({...form,metraje:12},null),/guardada/);assert.equal(f.rows.size,1);
  await f.client().clear(f.intent.requestKey);
  await assert.rejects(f.client({transport:async()=>{throw Error('offline');}}).submit(form,file()));
  f.intent.photo=new File(['changed'],'changed.png',{type:'image/png'});
  const count=f.requests.length;await assert.rejects(f.client().resume(),/verificar/);assert.equal(f.requests.length,count);
});

test('unsupported photo is rejected before persistence or HTTP; text-only requires an explicit second submit',async()=>{
  const f=fixture();const c=f.client();await assert.rejects(c.submit(form,new File(['x'],'bad.pdf',{type:'application/pdf'})),/quitarla/);
  assert.equal(f.intent,null);assert.equal(f.requests.length,0);
  assert.equal((await c.submit(form,null)).receipt.photoStatus,'not_requested');
});

test('hanging HTTP aborts at 15 seconds, preserves intent and permits an explicit same-key retry',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();let signal;
  const client=f.client({transport:(_url,options)=>new Promise((_resolve,reject)=>{
    signal=options.signal;signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
  })});
  const pending=client.submit(form,null);const rejected=assert.rejects(pending,/confirmar/);
  while(!signal)await new Promise(resolve=>setImmediate(resolve));
  const key=f.intent.requestKey;t.mock.timers.tick(14999);assert.equal(signal.aborted,false);
  t.mock.timers.tick(1);await rejected;assert.equal(signal.aborted,true);assert.equal(f.intent.requestKey,key);
  assert(!f.intent.response);
  const reopened=f.client();assert.equal((await reopened.resume()).receipt.photoStatus,'not_requested');
  assert.equal(f.requests[0].requestKey,key);assert.equal(f.rows.size,1);
});

test('canonical validation precedes persistence; whitespace-only or trimmed-short fields never lock the form',async()=>{
  for(const invalid of [{...form,nombre:'A '},{...form,descripcion:'          '}]){
    const f=fixture();await assert.rejects(f.client().submit(invalid,file()),/Revisá los datos/);
    assert.equal(f.intent,null);assert.equal(f.requests.length,0);
  }
  const f=fixture();await f.client().submit({...form,nombre:'  Ana <prueba>  ',telefono:' 0000000000 ',descripcion:'  Consulta <ficticia> sin HTML ejecutado  '},null);
  assert.deepEqual(f.requests[0].form,{...form,nombre:'Ana <prueba>',telefono:'0000000000',descripcion:'Consulta <ficticia> sin HTML ejecutado'});
  assert.deepEqual(f.intent.form,f.requests[0].form);
  const expanded=fixture();await expanded.client().submit({...form,nombre:'&'.repeat(30)},null);
  assert.equal(expanded.requests[0].form.nombre,'&'.repeat(30));
});

test('explicit pre-receipt 422 permits correction with the SAME UUID after reload',async()=>{
  const f=fixture();const refused=f.client({transport:async()=>Response.json({error:'INVALID_SUBMISSION'},{status:422})});
  await assert.rejects(refused.submit(form,file()),/rechazada/);
  const key=f.intent.requestKey;assert.equal(f.intent.rejected,true);assert.equal(f.intent.response,undefined);
  assert.equal((await f.client().recover()).requestKey,key);
  const corrected={...form,nombre:'Nombre corregido'};
  const result=await f.client().submit(corrected,file());
  assert.equal(result.receipt.photoStatus,'stored');assert.equal(f.intent.requestKey,key);
  assert.equal(f.intent.form.nombre,corrected.nombre);assert.equal(f.intent.rejected,undefined);
  assert.equal(f.rows.size,1);assert(f.requests.every(body=>body.requestKey===key));
});

test('a pre-existing invalid intent can request the explicit rejection before editing',async()=>{
  const f=fixture();await assert.rejects(f.client({transport:async()=>{throw Error('offline');}}).submit(form,null));
  f.intent.form={...form,nombre:'A ',descripcion:'          '};
  f.intent.fingerprint=sha(JSON.stringify([f.intent.form,null]));
  const key=f.intent.requestKey;
  await assert.rejects(f.client({transport:async()=>Response.json({error:'INVALID_SUBMISSION'},{status:422})}).resume(),/rechazada/);
  await f.client().submit(form,null);assert.equal(f.intent.requestKey,key);assert.equal(f.rows.size,1);
});

for(const [status,body] of [[409,{error:'RECEIPT_CONFLICT'}],[429,{error:'INTAKE_LIMIT'}],[503,{error:'INTAKE_UNAVAILABLE'}],
  [422,{error:'UNKNOWN'}],[422,{error:'INVALID_SUBMISSION',unexpected:true}]])test(`uncertain refusal ${status}/${body.error} cannot release the saved intent`,async()=>{
  const f=fixture();await assert.rejects(f.client({transport:async()=>Response.json(body,{status})}).submit(form,null));
  const key=f.intent.requestKey;assert.equal(f.intent.rejected,undefined);
  await assert.rejects(f.client().submit({...form,nombre:'Changed'},null),/guardada/);assert.equal(f.intent.requestKey,key);
});

test('422 HTML, receipt already saved, or receipt arriving from another tab cannot unlock editing',async()=>{
  const f=fixture();await assert.rejects(f.client({transport:async()=>new Response('<h1>422</h1>',{status:422})}).submit(form,null));
  assert.equal(f.intent.rejected,undefined);
  const key=f.intent.requestKey;
  await assert.rejects(f.client({transport:async(...args)=>{
    const accepted=await(await f.transport(...args)).json();await f.store.saveReceipt(key,accepted,f.intent.fingerprint);
    return Response.json({error:'INVALID_SUBMISSION'},{status:422});
  }}).resume(),/verificar/);
  assert.equal(f.intent.response.receipt.status,'received');assert.equal(f.intent.rejected,undefined);
  await assert.rejects(f.client({transport:async()=>Response.json({error:'INVALID_SUBMISSION'},{status:422})}).resume());
  assert.equal(f.intent.response.receipt.status,'received');assert.equal(f.intent.rejected,undefined);
});

for(const status of [200,422])test(`late ${status} for an old fingerprint cannot change the corrected pending intent`,async()=>{
  const f=fixture();let reply;
  const sending=f.client({transport:()=>new Promise(resolve=>{reply=resolve;})}).submit(form,null);
  const rejected=assert.rejects(sending);
  while(!reply)await new Promise(resolve=>setImmediate(resolve));
  const old=structuredClone(f.intent),corrected={...form,nombre:'Corrección en otra pestaña'};
  await f.store.markRejected(old.requestKey,old.fingerprint);
  await f.store.create({...old,form:corrected,fingerprint:sha(JSON.stringify([corrected,null]))});
  reply(Response.json(status===422?{error:'INVALID_SUBMISSION'}:{id:'old-receipt',photoSaved:true,receipt:{requestId:sha(old.requestKey),receivedAt:'2026-12-12T12:00:00.000Z',status:'received',photoStatus:'not_requested'}},{status}));
  await rejected;
  assert.equal(f.intent.requestKey,old.requestKey);assert.deepEqual(f.intent.form,corrected);
  assert.notEqual(f.intent.rejected,true);assert.equal(f.intent.response,undefined);
});
