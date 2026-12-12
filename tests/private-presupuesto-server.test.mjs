import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/utils/presupuestoApi.js', import.meta.url), 'utf8');
function client() {
  return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')+'#'+crypto.randomUUID());
}
const form = {nombre:'Nombre de ensayo', telefono:'0000000000', tipo_proyecto:'Otro', metraje:11, descripcion:'Consulta ficticia'};
function storage() {
  const m = new Map();
  return {getItem:k=>m.get(k)??null, setItem:(k,v)=>m.set(k,v), removeItem:k=>m.delete(k)};
}

test('same-origin server receipt survives a reload and pending photo; a late response cannot clear another order', async()=>{
  const requests = [];
  let step = 0, resolveA;
  const original=globalThis.fetch;
  Object.defineProperty(globalThis,'sessionStorage',{value:storage(),configurable:true});
  Object.defineProperty(globalThis,'localStorage',{value:storage(),configurable:true});
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,'/api/public/presupuestos');assert.equal(options.method,'POST');
    assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
    requests.push(JSON.parse(options.body));
    switch(++step){
      case 1: throw Error('simulated lost HTTP reply');
      case 2: return Response.json({id:'order-1',photoSaved:false});
      case 3: return Response.json({id:'order-1',photoSaved:true});
      case 4: return new Promise(ok=>{resolveA=ok;});
      case 5: return Response.json({id:'order-b',photoSaved:false});
      case 6: return Response.json({id:'order-b',photoSaved:true});
      default: throw Error('unexpected request');
    }
  };
  try {
    const file=new File([new Uint8Array([1,2,3])],'synthetic.png',{type:'image/png'});
    const first=await client();
    await assert.rejects(first.submitPresupuesto(form,file),/simulated lost/);
    const persisted=JSON.parse(sessionStorage.getItem('inmejora_quote_pending_v1'));
    assert.deepEqual(Object.keys(persisted).sort(),['fingerprint','key']);
    const reopened=await client();
    assert.equal((await reopened.submitPresupuesto(form,file)).photoSaved,false);
    assert.equal((await reopened.submitPresupuesto(form,file)).id,'order-1');
    assert.equal(new Set(requests.map(r=>r.requestKey)).size,1);
    assert.equal(requests[0].photo.base64,'AQID');
    const a=reopened.submitPresupuesto(form,null);
    while(!resolveA) await new Promise(ok=>setImmediate(ok));
    const other={...form,metraje:12};
    await reopened.submitPresupuesto(other,null);
    resolveA(Response.json({id:'order-a',photoSaved:true}));await a;
    await (await client()).submitPresupuesto(other,null);
    assert.notEqual(requests[3].requestKey,requests[4].requestKey);
    assert.equal(requests[4].requestKey,requests[5].requestKey);
    await assert.rejects(reopened.submitPresupuesto(form,new File(['x'],'bad.pdf',{type:'application/pdf'})),/JPG/);
    assert.equal(requests.length,6);
  } finally {globalThis.fetch=original;}
});
