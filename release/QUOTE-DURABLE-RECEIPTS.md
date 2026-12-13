# Recibos recuperables del formulario público

Base Web: `213235127563b1fa72db836878f38d310d9bf82a`. Rama: `codex/web-quote-durable-receipts`. Este cambio no activa rutas, migraciones ni proveedores y no modifica el contacto global.

Antes de la primera petición se confirma una transacción IndexedDB con `durability: strict`: clave UUID4, datos del formulario, descriptor SHA-256/tipo/tamaño y archivo original. Una solicitud pendiente se recupera al abrir la página; conserva datos, archivo y clave. Un fallo de almacenamiento impide iniciar una nueva petición. El formulario no borra datos por un fallo de red ni usa almacenamiento local como autoridad del servidor.

El esquema compartido por formulario y API aplica `trim` antes de límites y validación, y se persiste su resultado canónico. Coincide con los campos normalizados por Core, sin expandir caracteres mediante entidades HTML; los únicos consumidores son este formulario y API, y su presentación es texto React. Nombre `A ` y descripción de espacios se rechazan antes de persistir o enviar.

Un rechazo se acredita exclusivamente con HTTP 422 y JSON exacto `{error:"INVALID_SUBMISSION"}`, en la consulta inicial sin bytes y sin recibo previo. La intención se marca como corregible, no se borra: al corregir conserva la misma UUID. Tanto rechazo como recibo se aplican transaccionalmente sólo a la UUID y huella del contenido enviado. Respuestas tardías de un contenido anterior y recibos guardados por otra pestaña no permiten sobrescribir el intento actual. 409, 429, 503, HTML, JSON desconocido y timeout conservan la intención inmutable. Las solicitudes inválidas conservadas por una versión anterior pueden consultar el rechazo desde la interfaz antes de habilitar su corrección.

El primer `POST /api/public/presupuestos` contiene `{requestKey, form, expectedPhoto?, photo:null}`. Sólo su recibo confirmado permite el segundo POST con la misma identidad y `{type,base64}`. Recuperar/reintentar siempre consulta primero con `photo:null`; si el servidor ya devuelve `stored`, no se suben otra vez los bytes. Cada petición tiene un límite de 15 segundos con AbortController y no hay reintento automático.

Contrato del recibo:

- `id`: cadena no vacía, máximo 128 caracteres; estable para la solicitud.
- `receipt.requestId`: SHA-256 hexadecimal de la clave UUID4, nunca la clave en pantalla.
- `receipt.receivedAt`: fecha UTC canónica de `Date.toISOString()`, estable y validada mediante conversión inversa.
- `receipt.status`: `received`.
- `receipt.photoStatus`: `not_requested`, `pending` o `stored`. `photoSaved` es `true` para `not_requested`/`stored` y `false` sólo para `pending`, por compatibilidad con Core.

La interfaz distingue solicitud recibida de foto pendiente y muestra el comprobante completo. Una respuesta inválida no se acredita. Los recibos conservados localmente se etiquetan como última copia guardada; una nueva consulta los verifica contra el servidor. La copia local se borra explícitamente sólo cuando la solicitud está completa. El usuario puede quitar una foto no admitida antes del envío y conservar el texto. No se abre WhatsApp ni se ofrece como alternativa al guardado; se retiró la CTA heredada de este modal.

Verificación offline (12/12/2026):

- Node 20.20.2, compatible con el major 20 del Dockerfile: `node --test tests/private-presupuesto-server.test.mjs`, 32/32 PASS.
- Playwright 1.63.0, Edge existente, IndexedDB real: `node --test tests/private-presupuesto-indexeddb.test.mjs tests/private-presupuesto-form.test.mjs`, 2/2 PASS. Todas las peticiones de aplicación se interceptan y el contexto permanece offline. No hay servidor, base externa ni proveedor.
- El formulario real se compila con esbuild 0.18.20 y se monta en Chromium a 390 px. Se sustituyen únicamente cabecera, pie, SEO y analytics. Comprueba foto no admitida, validación canónica antes del envío, timeout que libera el botón, recuperación de una intención antigua inválida, rechazo 422 y corrección con la misma UUID tras recarga, foto pendiente, comprobante completo y ausencia de CTA WhatsApp. Es prueba funcional del componente, no aceptación visual de la aplicación completa.
- La prueba de IndexedDB aborta una transacción después de `put` y antes de su commit (cero HTTP), conserva archivo/UUID tras recarga y dos reinicios del navegador, concilia la respuesta perdida de la foto sin resubirla y preserva el estado ante una respuesta tardía de otra pestaña.
- Build completo de la aplicación: `PASS_BUILD_ONLY`, Vite 4.5.5/Node 24.22.3, 3148 módulos y 112 artefactos. Los 242 hashes de fuentes del manifiesto se cotejaron contra este árbol final: coincidencia completa. Sin `.env`, red ni lifecycle; se excluyeron configuración automática, directorio público y `generate-llms`. SHA-256 de `evidence.json`: `31afd302e7a7545db200d5085e613c8e73aca69009b49a4ee49443dd111b0e90`. Esto acredita compilación, no una imagen publicada ni despliegue.
- Prueba HTTP cruzada Core→este cliente, informada por el integrador: 1/1 PASS; respuesta perdida después del commit, mismo registro pendiente, foto privada y replay sin segundo upload.
- `git diff --check` y análisis JSX: PASS. No se instalaron dependencias. No hay script de typecheck ni configuración ESLint versionada en esta base. La instalación conjunta con Core y la aceptación de imagen quedan fuera de esta verificación.

Límites: la persistencia depende del almacenamiento de este navegador; borrar sus datos o perder el dispositivo elimina la copia de recuperación. No se promete recuperación entre dispositivos. Fotos de formato/tamaño admitido cuya carga falla conservan `pending`; no se cambian silenciosamente sus bytes o descriptor. Una foto inválida o un fallo permanente puede bloquear otra solicitud desde ese navegador hasta revisar la pendiente; el registro y el comprobante existentes se conservan. No se promete recuperar bytes inválidos. El backend sigue siendo responsable de commit, deduplicación, cuotas y validación de contenido. Este recibo no prueba entrega de mensajes, lectura de CRM ni despliegue.
