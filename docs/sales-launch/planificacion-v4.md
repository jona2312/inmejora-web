# Planificación opcional en QA

Base web de PR #45, 99b01a5c8f58ebe2c6696f71ba06f676e031526e. Core de PR #165, 13e5be4d53ba76ee2cdd5b7acccf5301635d6ca9. Ramas codex/planificacion-v4-qa, sin cambios iniciales.

## Contrato y aceptación
En revisión, conservar la inversión y el inicio que el cliente haya declarado en texto o dictado. Permitir agregar, corregir u omitir cada dato por separado, sin otro paso. Los controles de revisión prevalecen sobre el relato. La simulación local no envía datos. El adaptador controlado conserva lead.v1 y omite project.planning si está vacío.

El CRM guarda el plan en el proyecto de la consulta original y devuelve la información comercial al operador autorizado. La moneda identifica lo declarado. No se convierte, calcula ni usa para evaluar la elegibilidad. El plazo es una preferencia de inicio, no una reserva ni el reloj de revisión comercial. La clasificación y la derivación son sugerencias internas sujetas a revisión.

Aceptar solo si se prueba la omisión, el cambio de modo, la corrección, el reintento y la consulta de la ficha con aislamiento entre proyectos. Usar datos sintéticos y servicios locales. No desplegar, fusionar ni activar integraciones.

## Preferencia de pago V4
En la rama codex/pagos-combinados-v4-qa sobre la PR #47 se agrega project.planning.payment. Los ocho valores opcionales son cash, transfer, debit, credit, installments, mixed, financing y advisor. Una declaración reconocida en el relato se resume sin volver a preguntarla. En revisión se puede corregir o quitar. Si no hay una preferencia clara, la selección queda abierta.

El pedido de cotización funciona con cualquier elección o sin ella. No se capturan datos bancarios, importes de cobro ni tarjetas. El tarifario de QA y el cálculo por obra pertenecen al CRM sobre su PR #167. Validar las dos ramas juntas antes de promover el contrato. El HTML de demostración usa envío simulado y no persiste consultas en el CRM.
