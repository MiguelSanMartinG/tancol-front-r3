# Buzón para backend

Lo que el front ya dejó listo y que necesita al backend para funcionar con datos reales.
Cada documento explica **qué hace la pantalla, las reglas de negocio, los datos y los endpoints** que espera el front.

> Se actualiza con cada cambio que se pide en el front. La fecha de la última actualización está al final de este archivo.

## Estado

| # | Tema | Prioridad | Estado en el front | Qué necesita del backend |
|---|------|-----------|--------------------|--------------------------|
| 1 | [Inventario diario de insumos](01-inventario-diario-insumos.md) | Alta | **Conectado** a `inventario-diario/...` | Publicar la rama `feat/inventario-diario` |
| 2 | [Confirmación de solicitudes de stock](02-confirmacion-solicitudes-stock.md) | Alta | **Conectado** (aceptar / rechazar) | Publicar la rama `feat/inventario-diario` |
| 3 | [Notificaciones del inventario diario](03-notificaciones.md) | Alta | Tipos, textos y navegación listos | Crear los 3 tipos y generarlos |
| 4 | [Registro de módulos y permisos](04-modulos-y-permisos.md) | Alta | **Conectado**: visibilidad por permisos del rol y `mis-permisos` | Dar de alta los módulos (incluido en la rama) |
| 5 | [Catálogos que se requieren](05-catalogos-requeridos.md) | Alta | **Conectado**: almacén del departamento y responsable del almacén | Publicar los campos nuevos |
| 6 | [Filtros de fecha en consultas y reportes](06-filtros-de-fecha.md) | Media | Terminado | Confirmar cómo interpreta los rangos |
| 7 | [Preferencias por usuario](07-preferencias-de-usuario.md) | Baja | Se guardan en el navegador | Nada: el endpoint existe, el front aún no lo usa |
| 8 | [Cambios solo de front](08-cambios-solo-front.md) | — | Terminado | Nada (referencia) |
| 9 | [Inventario diario: ajustes del 27-11](09-inventario-diario-ajustes.md) | Alta | Terminado; usa campos opcionales si llegan | **Hecho** en back `feat/mejoras-01` (V26), sin publicar |
| 10 | [Cuadre de inventario: tipo y categorías](10-cuadre-de-inventario.md) | Media | Terminado; manda `tipo` e `idsCategoria` | **Hecho** en back `feat/mejoras-01` (V27), sin publicar |
| 11 | [Liquidación: botón Cancelar y descuentos en el reporte](11-reporte-liquidacion-pendiente.md) | Media | **Pendiente**: rama `fix/reporte-liquidacion-descuentos` sin unir | Nada; revisar con el otro desarrollador |
| 12 | [Documentos del empleado: vigencia y aviso](12-documentos-empleado-vigencia.md) | Media | Terminado: casilla «Tiene vigencia» en todos, vencidos en rojo | Aceptar `fecha`/`fechaVigencia` en todos los tipos y generar `DOCUMENTO_EMPLEADO_VIGENCIA` |
| 13 | [Empleado sin acceso al sistema](13-empleado-sin-acceso.md) | Alta | Terminado: rol y contraseña opcionales | Aceptar `idRol: null` y sin `password`; bloquear login sin acceso |
| 14 | [Códigos postales: autollenado de la dirección](14-codigos-postales.md) | Media | Terminado; sin el endpoint se captura a mano | Cargar el catálogo de SEPOMEX y crear `GET codigos-postales/:cp` |
| 15 | [Constancia de situación fiscal en clientes y proveedores](15-constancia-fiscal-clientes-proveedores.md) | Media | Terminado; opcional | Endpoints de archivo y campo `constanciaFiscal` en cliente y proveedor |

## Convenciones

- Base de la API: `environment.apiUrl` (hoy `https://back.purificadoratancol.com/api/v1/`). Las rutas de este buzón son relativas a esa base.
- Fechas: ISO 8601 en hora local del negocio (America/Mexico_City). Rangos: inicio a las 00:00:00 y fin a las 23:59:59.999. En `inventario-diario/...` los filtros `fecha`, `inicio` y `fin` son `AAAA-MM-DD`.
- Folios: `IDI-00001` (partidas de inventario diario) y `SDS-00001` (solicitudes de stock). Los genera el backend.
- Firmas: el front envía la imagen de la firma como archivo PNG en `FormData` (campo `archivo`); la respuesta trae el nombre y se muestra desde `images/<nombre>`.
- Errores de regla de negocio: `409` con `{ "status": 409, "message": "texto para el usuario" }`; el front muestra ese texto tal cual.

## Dónde está el código del front

| Tema | Archivos |
|------|----------|
| Inventario diario | `src/app/dashboard/modules/inventario-diario/` (las llamadas están en `services/inventario-diario.service.ts`) |
| Confirmación de stock | `src/app/dashboard/modules/confirmacion-stock/` |
| Notificaciones | `src/app/core/services/notificaciones.service.ts`, `src/app/dashboard/principal/notificacion-vista.ts` |
| Menú y acceso | `src/app/dashboard/navigation/funcionalidades.data.ts`, `src/app/core/guards/auth.guard.ts` |

---
Última actualización: 2026-11-30 · versión del front 1.5.0
