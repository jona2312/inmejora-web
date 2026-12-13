import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve,sep,delimiter,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('@playwright/test');
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const built=await build({entryPoints:[fileURLToPath(new URL('../src/utils/presupuestoApi.js',import.meta.url))],bundle:true,write:false,format:'esm',platform:'browser',
  nodePaths:[...(process.env.NODE_PATH||'').split(delimiter).filter(Boolean),dirname(dirname(require.resolve('zod')))]});
const sources=new Map([
  ['/src/utils/presupuestoApi.js',built.outputFiles[0].text],
  ['/src/utils/presupuestoPending.js',await readFile(new URL('../src/utils/presupuestoPending.js',import.meta.url),'utf8')],
]);
const form={nombre:'Prueba sintética',telefono:'0000000000',tipo_proyecto:'Otro',metraje:11,descripcion:'Ensayo aislado de persistencia'};

test('real Chromium IndexedDB: abort, reload, browser restart, committed receipt and lost upload reply',async()=>{
  const profile=await mkdtemp(join(tmpdir(),'quote-indexeddb-'));
  const rows=new Map(),requests=[];let context,page,mode='before-send',writes=0,uploads=0;
  async function open() {
    context=await chromium.launchPersistentContext(profile,{headless:true,serviceWorkers:'block',...(process.platform==='win32'?{channel:'msedge'}:{})});
    // Every application request is fulfilled locally or aborted. No server or external service.
    await context.setOffline(true);
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!=='https://quote.invalid')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated receipt fixture</title>'});
      if(sources.has(url.pathname))return route.fulfill({contentType:'text/javascript',body:sources.get(url.pathname)});
      if(url.pathname!=='/api/public/presupuestos')return route.abort();
      const body=route.request().postDataJSON();requests.push(body);
      if(mode==='before-send')return route.abort();
      let row=rows.get(body.requestKey);
      if(!row){
        assert.equal(body.photo,null);
        row={id:'synthetic-1',photoSaved:!body.expectedPhoto,receipt:{requestId:createHash('sha256').update(body.requestKey).digest('hex'),receivedAt:'2026-12-12T12:00:00.000Z',status:'received',photoStatus:body.expectedPhoto?'pending':'not_requested'}};
        rows.set(body.requestKey,row);
      }
      if(body.photo){
        uploads++;assert.equal(body.photo.base64,'AQID');
        if(row.receipt.photoStatus!=='stored')writes++;
        row.photoSaved=true;row.receipt.photoStatus='stored';
        if(mode==='lost-upload-reply')return route.abort();
      }
      return route.fulfill({contentType:'application/json',body:JSON.stringify(row)});
    });
    page=context.pages()[0]||await context.newPage();await page.goto('https://quote.invalid/');
    await page.evaluate(async()=>{window.api=await import('/src/utils/presupuestoApi.js');window.pending=await import('/src/utils/presupuestoPending.js');});
  }
  try {
    await open();
    // Abort the actual IndexedDB transaction after put succeeds: no first HTTP request.
    const aborted=await page.evaluate(async form=>{
      const wrapped={open:(...args)=>{
        const request=indexedDB.open(...args);
        return new Proxy(request,{set(target,key,value){
          if(key==='onsuccess')target.onsuccess=event=>{
            const db=target.result,original=db.transaction.bind(db);
            db.transaction=(...args)=>{
              const tx=original(...args);
              if(args[1]==='readwrite'){
                const originalStore=tx.objectStore.bind(tx);
                tx.objectStore=(...args)=>{
                  const store=originalStore(...args),put=store.put.bind(store);
                  store.put=(...args)=>{const result=put(...args);result.onsuccess=()=>tx.abort();return result;};return store;
                };
              }return tx;
            };value(event);
          };else target[key]=value;return true;
        },get(target,key){const value=target[key];return typeof value==='function'?value.bind(target):value;}});
      }};
      const client=window.api.createPresupuestoClient({store:window.pending.createPendingStore(wrapped),transport:()=>{throw Error('HTTP_MUST_NOT_RUN');}});
      try{await client.submit(form,null);return 'unexpected success';}catch(error){return error.message;}
    },form);
    assert.match(aborted,/almacenamiento/);assert.equal(requests.length,0);
    assert.equal(await page.evaluate(()=>window.api.recoverPresupuesto()),null);

    const error=await page.evaluate(async form=>{
      try{await window.api.submitPresupuesto(form,new File([new Uint8Array([1,2,3])],'fixture.png',{type:'image/png'}));return null;}
      catch(error){return error.message;}
    },form);
    assert.match(error,/confirmar/);assert.equal(rows.size,0);
    const before=await page.evaluate(async()=>{const intent=await window.api.recoverPresupuesto();return {key:intent.requestKey,bytes:[...new Uint8Array(await intent.photo.arrayBuffer())],form:intent.form};});
    assert.deepEqual(before.bytes,[1,2,3]);assert.deepEqual(before.form,form);
    const stale=await page.evaluate(async()=>{
      const store=window.pending.createPendingStore(),old=await store.read();
      await store.markRejected(old.requestKey,old.fingerprint);
      const form={...old.form,nombre:'Corrección de fixture'};
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([form,old.expectedPhoto])));
      const fingerprint=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
      await store.create({...old,form,fingerprint});
      await store.markRejected(old.requestKey,old.fingerprint);
      let denied=false;
      try{await store.saveReceipt(old.requestKey,{id:'stale',photoSaved:true,receipt:{receivedAt:'2026-12-12T12:00:00.000Z',photoStatus:'stored'}},old.fingerprint);}catch{denied=true;}
      const current=await store.read();return {denied,rejected:!!current.rejected,receipt:!!current.response,key:current.requestKey};
    });
    assert.deepEqual(stale,{denied:true,rejected:false,receipt:false,key:before.key});
    await page.reload();await page.evaluate(async()=>{window.api=await import('/src/utils/presupuestoApi.js');});
    assert.equal(await page.evaluate(async()=>(await window.api.recoverPresupuesto()).requestKey),before.key);
    await context.close();context=null;

    mode='lost-upload-reply';await open();
    const pending=await page.evaluate(()=>window.api.resumePresupuesto());
    assert.equal(pending.receipt.photoStatus,'pending');assert.equal(pending.photoSaved,false);
    assert.equal(rows.size,1);assert.equal(writes,1);assert.equal(uploads,1);
    await context.close();context=null;

    mode='success';await open();
    const done=await page.evaluate(()=>window.api.resumePresupuesto());
    assert.equal(done.receipt.photoStatus,'stored');assert.equal(done.id,pending.id);
    assert.equal(done.receipt.receivedAt,pending.receipt.receivedAt);
    assert.equal(rows.size,1);assert.equal(uploads,1);assert.equal(writes,1);
    assert(requests.every(body=>body.requestKey===before.key));

    // Two actual tabs share the saved request, and a late pending receipt cannot regress it.
    const second=await context.newPage();await second.goto('https://quote.invalid/');
    assert.equal(await second.evaluate(async()=>{const api=await import('/src/utils/presupuestoApi.js');return (await api.recoverPresupuesto()).requestKey;}),before.key);
    const status=await second.evaluate(async({key,pending})=>{
      const {createPendingStore}=await import('/src/utils/presupuestoPending.js');
      const store=createPendingStore();await store.saveReceipt(key,pending,(await store.read()).fingerprint);return (await store.read()).response.receipt.photoStatus;
    },{key:before.key,pending:{id:pending.id,photoSaved:false,receipt:pending.receipt}});
    assert.equal(status,'stored');
  } finally {
    if(context)await context.close();
    const target=resolve(profile),base=resolve(tmpdir())+sep;
    assert(target.startsWith(base)&&target.split(sep).at(-1).startsWith('quote-indexeddb-'));
    await rm(target,{recursive:true,force:true});
  }
});
