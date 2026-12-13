import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {dirname,resolve,delimiter} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium,expect}=require('@playwright/test');
const {build}=require('esbuild');
const root=fileURLToPath(new URL('..',import.meta.url));

test('real form: unsupported photo, timeout, reload, pending photo and visible receipt without WhatsApp',async()=>{
  const bundle=await build({
    stdin:{contents:"import React from 'react';import{createRoot}from'react-dom/client';import Page from './src/pages/PresupuestoPage.jsx';createRoot(document.getElementById('root')).render(<Page/>);",resolveDir:root,loader:'jsx'},
    bundle:true,write:false,platform:'browser',format:'esm',define:{'process.env.NODE_ENV':'"production"'},
    nodePaths:[...(process.env.NODE_PATH||'').split(delimiter).filter(Boolean),dirname(dirname(require.resolve('react')))],
    plugins:[{name:'isolated-form',setup(build){
      build.onResolve({filter:/^@\/(components\/(Header|Footer|SEOHead)|hooks\/usePresupuestoAnalytics)$/},args=>({path:args.path,namespace:'fixture'}));
      build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path.includes('Analytics')?'export const usePresupuestoAnalytics=()=>({trackView(){}});':'export default function Fixture(){return null;}'}));
      build.onResolve({filter:/^@\//},args=>{
        const base=resolve(root,'src',args.path.slice(2));
        return {path:[base,base+'.js',base+'.jsx'].find(existsSync)};
      });
    }}],
  });
  const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
  const requests=[],rows=new Map();let mode='hang',photoWrites=0;
  await context.setOffline(true);
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://quote.invalid')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div><script type="module" src="/app.js"></script>'});
    if(url.pathname==='/app.js')return route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text});
    if(url.pathname==='/api/public/presupuestos'){
      const body=route.request().postDataJSON();requests.push(body);
      if(mode==='hang')return;
      if(mode==='validation422')return route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({error:'INVALID_SUBMISSION'})});
      let row=rows.get(body.requestKey);
      if(!row){row={id:'fixture-form-1',photoSaved:false,receipt:{requestId:createHash('sha256').update(body.requestKey).digest('hex'),receivedAt:'2026-12-12T12:00:00.000Z',status:'received',photoStatus:'pending'}};rows.set(body.requestKey,row);}
      if(body.photo){
        if(mode==='photo-fails')return route.abort();
        photoWrites++;row.photoSaved=true;row.receipt.photoStatus='stored';
      }
      return route.fulfill({contentType:'application/json',body:JSON.stringify(row)});
    }
    return route.abort();
  });
  try{
    const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('https://quote.invalid/');await page.clock.install();
    await expect(page.getByRole('button',{name:'Solicitar Presupuesto'})).toBeEnabled();
    await page.getByLabel('Nombre completo').fill('Ensayo ficticio');
    await page.getByLabel('Teléfono (WhatsApp)').fill('0000000000');
    await page.getByText('Otro',{exact:true}).click();
    await page.getByLabel('Metraje estimado').fill('11');
    await page.getByLabel('Detalles del proyecto').fill('Consulta sintética del formulario');
    await page.getByLabel('Nombre completo').fill('A ');
    await page.getByLabel('Detalles del proyecto').fill('          ');
    await page.getByRole('button',{name:'Solicitar Presupuesto'}).click();
    await expect(page.getByText('El nombre debe tener al menos 2 caracteres',{exact:true})).toBeVisible();
    await expect(page.getByLabel('Nombre completo')).toBeEnabled();assert.equal(requests.length,0);
    await page.getByLabel('Nombre completo').fill('Ensayo ficticio');
    await page.getByLabel('Detalles del proyecto').fill('Consulta sintética del formulario');
    await page.locator('input[type=file]').setInputFiles({name:'unsupported.pdf',mimeType:'application/pdf',buffer:Buffer.from('synthetic')});
    await expect(page.getByText('Solo se permiten imágenes JPG, PNG o WEBP',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Quitar foto y enviar sólo los datos'}).click();
    await expect(page.getByLabel('Nombre completo')).toHaveValue('Ensayo ficticio');assert.equal(requests.length,0);
    await page.locator('input[type=file]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from([1,2,3])});
    await page.getByRole('button',{name:'Solicitar Presupuesto'}).click();
    await expect(page.getByRole('button',{name:'Enviando...'})).toBeDisabled();
    await expect.poll(()=>requests.length).toBe(1);
    await page.clock.fastForward(15000);
    await expect(page.getByText('Hubo un problema',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Entendido'}).click();
    await expect(page.getByRole('button',{name:'Consultar y completar mi solicitud'})).toBeEnabled();
    await expect(page.getByLabel('Nombre completo')).toHaveValue('Ensayo ficticio');
    const key=requests[0].requestKey;assert.equal(rows.size,0);

    // A request persisted by the old client may contain fields that now fail validation.
    await page.evaluate(async()=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('inmejora_quote_intents_v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const intent=await new Promise((resolve,reject)=>{const tx=db.transaction('intents','readonly'),r=tx.objectStore('intents').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      intent.form.nombre='A ';intent.form.descripcion='          ';
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([intent.form,intent.expectedPhoto||null])));
      intent.fingerprint=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      await new Promise((resolve,reject)=>{const tx=db.transaction('intents','readwrite',{durability:'strict'});tx.objectStore('intents').put(intent,'current');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});db.close();
    });

    await page.reload();
    await expect(page.getByRole('button',{name:'Consultar y completar mi solicitud'})).toBeEnabled();
    await expect(page.getByLabel('Nombre completo')).toHaveValue('A ');
    await expect(page.getByLabel('Nombre completo')).toBeDisabled();
    mode='validation422';await page.getByRole('button',{name:'Consultar y completar mi solicitud'}).click();
    await expect(page.getByText('Hubo un problema',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Entendido'}).click();
    await expect(page.getByLabel('Nombre completo')).toBeEnabled();
    await expect(page.getByText('Solicitud rechazada: corregí los datos',{exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button',{name:'Corregir y reenviar solicitud'})).toBeEnabled();
    await page.getByLabel('Nombre completo').fill('  Nombre corregido  ');
    await page.getByLabel('Detalles del proyecto').fill('  Consulta corregida del formulario  ');
    mode='photo-fails';await page.getByRole('button',{name:'Corregir y reenviar solicitud'}).click();
    await expect(page.getByRole('heading',{name:'Solicitud recibida',exact:true})).toBeVisible();
    await expect(page.getByText('Solicitud recibida, foto pendiente.',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Volver al comprobante'}).click();
    const receipt=page.getByRole('region',{name:'Comprobante de solicitud'});
    await expect(receipt).toContainText('Solicitud recibida: fixture-form-1');
    await expect(receipt).toContainText('Foto pendiente.');
    await expect(receipt).not.toContainText('Solicitud enviada sin foto.');
    assert.equal(rows.size,1);assert.equal(photoWrites,0);
    assert.equal(requests.at(-1).form.nombre,'Nombre corregido');

    mode='success';await page.reload();
    await page.getByRole('button',{name:'Consultar y completar mi solicitud'}).click();
    await expect(page.getByRole('heading',{name:'Solicitud recibida',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Contactar por WhatsApp'})).toHaveCount(0);
    await page.getByRole('button',{name:'Volver al comprobante'}).click();
    await expect(receipt).toContainText('Foto guardada.');
    await expect(receipt).toContainText(createHash('sha256').update(key).digest('hex'));
    assert.equal(rows.size,1);assert.equal(photoWrites,1);assert(requests.every(body=>body.requestKey===key));
    assert.deepEqual(errors,[]);
  }finally{await context.close();await browser.close();}
});
