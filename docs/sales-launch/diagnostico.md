# Diagnóstico en la portada de INMEJORA

Esta entrega es para evaluación privada. La página de inicio muestra el diagnóstico como primera sección en los perfiles que habilita `localCoreEnabled`. La compilación ordinaria conserva SalesHero. No se cambia la ruta de contacto ni se inicia una sesión de Core al abrir el diagnóstico.

## Probar

1. En el entorno aislado que ya admite consultas de prueba, usar el perfil local de Core o la compilación controlada bajo HTTPS. Abrir `/?utm_source=instagram&utm_campaign=obra01` o `/?utm_source=facebook&utm_campaign=obra01`. Sin habilitar ningún anuncio.
2. Elegir **Hablar con el asistente**. Probar «Quiero pintar la cocina en Quilmes». Verificar el resumen editable sin volver a elegir pintura, ambiente o localidad. Si no se reconoce la localidad, el asistente la pregunta. Las reglas proponen una categoría y guardan el relato íntegro. Los valores se revisan antes del envío.
3. En otra sesión sintética elegir **Comenzar diagnóstico**, un servicio, un detalle y la localidad. Probar **Sumar fotos, ambiente o medidas**. Se aceptan hasta cuatro fotos privadas de 2 MB por archivo. No se necesita un documento.
4. Usar un nombre y correo sintéticos. El teléfono internacional es una alternativa de contacto, sin apertura de WhatsApp. Confirmar que no hay alta antes de consentir y pulsar **Pedir cotización**.
5. Comprobar en Core la recepción única del lead, proyecto y conversación, la campaña, las fotos en su proyecto y el acceso del operador. Verificar que el pedido quede pendiente de revisión humana. Si ya había un recibo en la sesión, se ofrece retomar ese hilo sin adjuntarle los datos nuevos.
6. Simular respuesta perdida. Al reintentar en la misma pantalla se conserva la clave. Si falla una foto se distingue del pedido registrado. No hay recuperación local de borradores o imágenes después de cerrar o recargar.

## Alcance

- El modo hablado usa lectura y dictado del navegador en español. Solo se solicita micrófono al pulsar **Dictar**. El navegador puede procesar el audio en línea. INMEJORA recibe texto revisado. La alternativa es escribir o usar el dictado del teclado. No hay llamadas a proveedores de IA ni reconocimiento de voz continuo.
- El campo de campaña conserva el origen reconocido y una etiqueta corta de campaña. Usar etiquetas sin datos personales. El adaptador envía `lead.v1` con intención `cotizacion` y sin adhesión a marketing. El aviso sigue siendo el de prueba de Core. Revisar el aviso y la admisión antes de cualquier apertura pública.
- Ejecutar `node --test tests/ci/diagnostico.test.mjs tests/ci/structured-intake.test.mjs tests/ci/sales-launch.test.mjs`. Compilar la aplicación completa con el procedimiento de QA del proyecto al integrar.
- Base web remota `fab61d03`. La composición privada de oficina `4f0a3c33` tiene cambios propios de presentación. Conservar la comparación antes/después al integrar y verificar que las dos entradas sigan visibles en el primer bloque. Validar la primera visita con el aviso de cookies, el teclado y los navegadores internos de Instagram y Facebook.
- Reversión mediante la versión web anterior. No se requieren migraciones ni cambios de configuración. Conservar cualquier solicitud que ya cuente con recibo.
