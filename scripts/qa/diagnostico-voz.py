"""Build a standalone demo from verified, already downloaded Spanish ASR assets.
Run from the repo root. No network access or API credentials are needed.
"""
import base64
import hashlib
import json
import io
import re
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path

assets, output = map(Path, sys.argv[1:])


def verified(name, sha):
    data = (assets / name).read_bytes()
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError(name)
    return data


model = verified('es.zip', '09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f')
license_text = verified('Apache.txt', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30')
library = verified('package/dist/vosk.js', '29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c')
archive = io.BytesIO()
with zipfile.ZipFile(io.BytesIO(model)) as original, tarfile.open(fileobj=archive, mode='w:gz',format=tarfile.GNU_FORMAT) as tar:
    for folder in ('model/', 'model/am/', 'model/conf/', 'model/graph/', 'model/graph/phones/', 'model/ivector/'):
        entry = tarfile.TarInfo(folder)
        entry.type = tarfile.DIRTYPE
        entry.mode = 0o755
        tar.addfile(entry)
    for item in original.infolist():
        if item.is_dir():
            continue
        info = tarfile.TarInfo('model/' + item.filename.split('/', 1)[1])
        info.size = item.file_size
        with original.open(item) as source:
            tar.addfile(info, source)

v = library.decode().replace('\r\n', '\n')
match = re.search(r"createBase64WorkerFactory\('([a-zA-Z0-9+/=]+)'", v)
w = base64.b64decode(match[1]).decode().replace('\r\n', '\n')
# Offline-only adaptations to vosk-browser 0.0.8. Use a memory-backed filesystem,
# supply the model as an ArrayBuffer, and distinguish flush from a pause.
for old, new in [
    ('this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);', ''),
    ('this.Vosk.syncFilesystem(true)', 'Promise.resolve()'),
    ('this.Vosk.syncFilesystem(false)', 'Promise.resolve()'),
    ('new URL(modelUrl, location.href.replace(/^blob:/, ""))', 'new URL(modelUrl)'),
    ('const { modelUrl } = message;', 'self.modelData=message.modelUrl; const modelUrl="file:///es";'),
    ('let response=yield fetch(url);', 'let response=new Response(self.modelData);self.modelData=null;'),
    ('this.model.delete();', 'if(this.model)this.model.delete();'),
]:
    if old not in w:
        raise ValueError('Unexpected worker format')
    w = w.replace(old, new)
flush = 'this.retrieveFinalResult(message.recognizerId)\n                    .then((result) => {'
if flush not in w:
    raise ValueError('Unexpected flush format')
w = w.replace(flush, flush + 'result.final=true;')
v = v.replace(match[1], base64.b64encode(w.encode()).decode())

build = """
const js = "import React from 'react'; import {createRoot} from 'react-dom/client';import Diagnostico from './src/components/diagnostico/Diagnostico.jsx';createRoot(document.querySelector('#root')).render(<Diagnostico demo/>)";
const result = require('esbuild').buildSync({stdin:{contents:js,resolveDir:'.',loader:'jsx'},bundle:true,
  write:false,outdir:'out',minify:true,define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'}});
process.stdout.write(JSON.stringify(Object.fromEntries(result.outputFiles.map(f=>[f.path.split('.').pop(),f.text]))));
"""
bundle = json.loads(subprocess.check_output(['node','-e',build]))
html = """<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; media-src data:; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>INMEJORA · Diagnóstico v4 · Prueba privada</title><style>body{margin:0;background:#101110;}"""
html += bundle['css'] + '</style></head><body><script>' + v + '</script>'
html += '<script type="application/octet-stream" id="dx-model">' + base64.b64encode(archive.getvalue()).decode() + '</script>'
html += '<div id="root"></div><script>' + bundle['js'] + '</script>'
info="""Voz sintética argentina Daniela, generada localmente con Piper y el modelo es_AR-daniela-high, entrenado por larcanio. Datos de OpenSLR 61 https://www.openslr.org/61/ con licencia CC BY-SA 4.0. Audios de INMEJORA adaptados a MP3 y bienvenida breve recortada en WAV, disponibles bajo CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/.
Vosk ES 0.42 small (Alpha Cephei) y vosk-browser 0.0.8 (Ciaran O'Reilly), Apache 2.0. Cambios en el worker para lectura del modelo desde memoria, sin descarga ni caché de IndexedDB y notificación del último resultado.
"""+license_text.decode()
html += '<details style="padding:10px 20px;color:#ccc;font:12px system-ui"><summary>Voz, motor de dictado y licencias</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+info.replace('&','&amp;').replace('<','&lt;')+'</pre></details></body></html>'

output.write_text(html, encoding="utf-8")
