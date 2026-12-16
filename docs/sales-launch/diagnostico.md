# Diagnóstico v4 en la portada de INMEJORA

Esta entrega es para evaluación privada. La página de inicio muestra el diagnóstico como primera sección en los perfiles que habilita `localCoreEnabled`. La compilación ordinaria conserva SalesHero. No se cambia la ruta de contacto ni se inicia una sesión de Core al abrir el diagnóstico.

## Prueba privada sin envíos

Abrir `inmejora.html` descargado, directamente en Chrome o Edge. Evitar la vista previa de adjuntos. Para probar por opciones o texto no hace falta micrófono. Usar datos ficticios, incluso en las fotos. En el archivo independiente, **Ver pedido de prueba** termina en «Simulación. No se envió ningún pedido». Recargar descarta la prueba. La demo no registra métricas, no llama a Core y no abre WhatsApp.

El camino guiado empieza en silencio. Elegir Pintura, Necesitan reparación y Bernal. Abrir **Ambiente, medidas y fotos** para declarar Cocina y 3 × 4 m si se desea. Son datos literales. Ruta 2 acepta una referencia opcional sin inferir municipio. Reformas generales conserva la categoría `reformar`. El resumen permite volver a editar el trabajo, el relato y la zona.

WhatsApp argentino agrega +54 9 a diez dígitos nacionales. Se usan los [códigos de área oficiales](https://www.argentina.gob.ar/pais/codigo-telefonia) para reconocer el área y el 15 local. La validación comprueba el formato, no la existencia de la línea. Para otros países elegir un prefijo o **Otro país** e ingresar el indicativo con +. **Usar correo** excluye el teléfono del pedido y viceversa. La autorización comienza desmarcada.

## Integración controlada

1. En el entorno aislado que ya admite consultas de prueba, usar el perfil local de Core o la compilación controlada bajo HTTPS. Abrir `/?utm_source=instagram&utm_campaign=obra01` o `/?utm_source=facebook&utm_campaign=obra01`. Sin habilitar ningún anuncio.
2. Elegir **Hablar con la asistente**. Probar «Quiero pintar la cocina en Quilmes». Verificar el resumen editable sin volver a elegir pintura, ambiente o localidad. Si no se reconoce la localidad, la asistente la pregunta. Las reglas proponen una categoría y guardan el relato íntegro. Los valores se revisan antes del envío.
3. En otra sesión sintética elegir **Comenzar diagnóstico**, un servicio, un detalle y la localidad. Probar **Ambiente, medidas y fotos**. Se aceptan hasta cuatro fotos privadas de 2 MB por archivo. No se necesita un documento.
4. Usar un nombre sintético y un solo medio de contacto. Confirmar que no hay alta antes de consentir y pulsar **Pedir cotización**.
5. Comprobar en Core la recepción única del lead, proyecto y conversación, la campaña, las fotos en su proyecto y el acceso del operador. Verificar que el pedido quede pendiente de revisión humana. Si ya había un recibo en la sesión, se ofrece retomar ese hilo sin adjuntarle los datos nuevos.
6. Simular respuesta perdida. Al reintentar en la misma pantalla se conserva la clave. Si falla una foto se distingue del pedido registrado. No hay recuperación local de borradores o imágenes después de cerrar o recargar.

## Alcance

- La web controlada reproduce preguntas pregrabadas con voz femenina argentina. El dictado en la web liviana usa reconocimiento del navegador con texto parcial y gestión de errores. Solo se solicita micrófono al pulsar **Dictar**. El navegador puede procesar el audio en línea. INMEJORA recibe texto revisado. La alternativa es escribir o usar el dictado del teclado. El dictado admite pausas durante el turno según el navegador. No se contrata un servicio de conversación en vivo.
- El campo de campaña conserva el origen reconocido y una etiqueta corta de campaña. Usar etiquetas sin datos personales. El adaptador envía `lead.v1` con intención `cotizacion` y sin adhesión a marketing. El aviso sigue siendo el de prueba de Core. Revisar el aviso y la admisión antes de cualquier apertura pública.
- Ejecutar `node --test tests/ci/diagnostico.test.mjs tests/ci/structured-intake.test.mjs tests/ci/sales-launch.test.mjs`. Compilar la aplicación completa con el procedimiento de QA del proyecto al integrar.
- Base web remota `fab61d03`. La composición privada de oficina `4f0a3c33` tiene cambios propios de presentación. Conservar la comparación antes/después al integrar y verificar que las dos entradas sigan visibles en el primer bloque. Validar la primera visita con el aviso de cookies, el teclado y los navegadores internos de Instagram y Facebook.
- Reversión mediante la versión web anterior. No se requieren migraciones ni cambios de configuración. Conservar cualquier solicitud que ya cuente con recibo.


## Prueba local con reconocimiento sin conexión

La demo independiente carga un modelo español en memoria. Autorizar el micrófono solo desde el archivo abierto en una pestaña de Chrome o Edge. Dictar, detener, revisar y corregir. Si se deniega el permiso se puede elegir un audio de hasta 90 segundos y 8 MB. No se envía el audio al servidor ni se abre una sesión del CRM. Verificar los nombres propios, en especial la localidad. Las transcripciones pueden confundirlos.

Para reconstruir el HTML desde la raíz del repositorio usar `python scripts/qa/diagnostico-voz.py CARPETA_DE_INSUMOS salida.html` con Python 3, Node y esbuild instalados. El script valida los SHA-256, trabaja sin red y necesita estos tres archivos en la carpeta indicada.

- `es.zip` es [vosk-model-small-es-0.42](https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip).
- `package/dist/vosk.js` proviene del paquete npm vosk-browser 0.0.8 de Ciaran O'Reilly.
- `Apache.txt` es [la licencia Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0.txt).

El modelo y el motor de la demo se distribuyen con la atribución y la licencia en el HTML. El cambio del worker evita descargas y caché persistente. El permiso de evaluación dinámica que requiere este motor se limita al archivo de demostración con conexiones bloqueadas. No trasladar esa política a la web pública. La salida pesa aproximadamente 59 MB. El dictado carga el modelo al iniciarse. En celulares hay que validar memoria, apertura de archivos locales y permiso del navegador en cada dispositivo. El modelo no se incluye en la compilación web.

Los audios de preguntas.json se sintetizaron localmente con Piper, voz argentina [Daniela high](https://huggingface.co/rhasspy/piper-voices/tree/main/es/es_AR/daniela/high), entrenamiento de larcanio a partir de [OpenSLR 61](https://www.openslr.org/61/). Las preguntas de INMEJORA se adaptaron a MP3 y la bienvenida se recortó en WAV bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Una pregunta sin clip se presenta en pantalla sin recurrir a una voz del sistema.

En `preguntas.json`, `production` documenta la voz instalada y la dirección para grabar las próximas muestras. Cada entrada de `prompts` tiene el texto y una clave de audio opcional en `clips`. La bienvenida usa el recorte aprobado de Daniela. Se mantienen los otros clips, que pueden variar frente al texto v4. La pregunta nueva de reformas queda escrita hasta que haya un clip aprobado. Para sustituir una locución, producir el archivo una vez fuera del cliente, añadirlo a `clips` y apuntar su clave desde `prompts`. No hay síntesis ni llamadas en vivo en el cliente.

Para una futura comparación de [síntesis](https://developers.openai.com/api/docs/guides/text-to-speech), evaluar Marin y Coral con voseo argentino y pausas a 135–145 palabras por minuto. Calandria es la referencia femenina argentina de [GPT-Live](https://developers.openai.com/api/docs/guides/live-conversations). Gleam y Willow pertenecen al catálogo Live. Ninguna de estas voces está activa. El asistente central y n8n quedan fuera de esta prueba.

## Prueba de la conversación

La bienvenida «Hola, soy la asistente virtual de INMEJORA. Contame, ¿qué te gustaría cambiar?» dura 4,93 segundos. El recorrido guiado comienza en silencio. Tocar **Dictar** interrumpe la locución. La demo escucha hasta que se elige **Detener** o se alcanzan 90 segundos. Probar con pausas entre frases y verificar que el resumen conserve ambientes, tareas y plazos. Si el cliente menciona primero la zona, la siguiente pregunta debe pedir el trabajo. El texto sigue siendo editable.

Probar «Quiero reformar la cocina en Berazategui. También quiero pintar las paredes y cambiar el piso. Me gustaría empezar en marzo». Algunas transcripciones fonéticamente parecidas disparan una confirmación. Rechazar la sugerencia y elegir Hudson debe conservar el relato. Si no hay coincidencia se ofrece la lista de localidades y un campo libre. La lista de variantes procede de audios sintéticos y no mide la precisión con clientes reales.

## Regresión reproducible sin servicios

Después de reconstruir el HTML, ejecutar desde la raíz con Chromium de Playwright instalado.

```sh
npm run lint
npm run test:ci
node --test tests/ci/diagnostico.test.mjs
npm run build:ci
npm run build:controlled
node scripts/ci/verify-controlled-build.mjs
node scripts/qa/diagnostico.mjs RUTA/inmejora.html RUTA/capturas RUTA/relato.wav
```

El tercer argumento es opcional. Para reproducir la prueba de Vosk usar el WAV sintético de la entrega con el relato anterior y dos pausas. Se espera una localidad dudosa que el usuario debe confirmar. Sin ese archivo se omite el caso acústico. El script prueba a 390 y 1280 px el archivo local, la portada ordinaria y la compilación controlada. Intercepta HTTPS y las respuestas de Core dentro de Playwright. Simula eventos de SpeechRecognition, denegación de micrófono y falta de soporte. No mide la exactitud del reconocimiento del navegador ni reemplaza una prueba física.

## Criterio comercial para el piloto

Comparar dos versiones con la misma campaña y distribución de tráfico al azar. En una destacar la opción guiada y en la otra la conversación, sin quitar ninguna entrada. Registrar por canal de adquisición, canal de contacto y versión las visitas únicas, inicios, pedidos con recibo, consultas calificadas, presupuestos enviados y obras cobradas. Excluir simulaciones, pruebas internas y duplicados de las oportunidades. Contar como recibidos únicamente los pedidos con recibo válido. Contar una consulta calificada cuando el equipo valide contacto, zona atendida y un trabajo cotizable.

Evaluar el margen de contribución adicional de las obras cobradas frente al costo adicional de atención por voz. El costo por obra adicional se calcula solo si la diferencia de obras es positiva, ajustando por volumen de visitas. La demo local no registra métricas ni envía consultas.
