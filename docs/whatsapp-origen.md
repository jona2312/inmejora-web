# Origen de las consultas de WhatsApp

Todos los enlaces de la web abren el chat del número comercial único (`src/config/contact.js`)
con un mensaje que termina en una línea de origen:

```
(Origen: web inmejora.com · Presupuestos · Formulario de presupuesto · página /presupuesto · ref WEB-PRESUPUESTO)
```

| Parte | Significado |
|---|---|
| `web inmejora.com` | canal |
| `Presupuestos` | origen de negocio, legible |
| `Formulario de presupuesto` | botón o sección que abrió el chat (opcional) |
| `página /presupuesto` | ruta, sin parámetros ni `#` |
| `ref WEB-PRESUPUESTO` | clave estable para el CRM |

## Claves

`home`, `presupuesto`, `cotizador`, `renderista`, `catalogo`, `contacto`, `planes`, `servicios`,
`proyectos`, `proveedores`, `pagos`, `portal`, `otro`. Si un enlace no declara origen, se deduce de la página.

## Para el CRM

`parseWhatsappOrigin(texto)` devuelve `{ channel, origin, origin_label, point, page }` o `null`.
El cliente puede borrar o editar la línea antes de enviar: es un dato declarado, útil para métricas,
no una prueba de procedencia. Registrar `null` como «origen desconocido», nunca como error.

## Analítica

Cada clic emite el evento `whatsapp_click` con `origin`, `point` y `page` si `gtag` está cargado.
No se envían datos personales.
