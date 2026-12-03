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
| 7 | [Preferencias por usuario](07-preferencias-de-usuario.md) | Baja | Se guardan en el navegador | Conectado (1.8.4): `GET/PUT usuarios/me/preferencias`; si no responde, se queda en el navegador |
| 8 | [Cambios solo de front](08-cambios-solo-front.md) | — | Terminado | Nada (referencia) |
| 9 | [Inventario diario: ajustes del 27-11](09-inventario-diario-ajustes.md) | Alta | Terminado; usa campos opcionales si llegan | **Hecho** en back `feat/mejoras-01` (V26), sin publicar |
| 10 | [Cuadre de inventario: tipo y categorías](10-cuadre-de-inventario.md) | Media | Terminado; manda `tipo` e `idsCategoria` | **Hecho** en back `feat/mejoras-01` (V27), sin publicar |
| 11 | [Liquidación: botón Cancelar y descuentos en el reporte](11-reporte-liquidacion-pendiente.md) | Media | **Hecho** (30-11): el PDF solo imprime «Total general» | Nada |
| 12 | [Documentos del empleado: vigencia y aviso](12-documentos-empleado-vigencia.md) | Media | Terminado: casilla «Tiene vigencia» en todos, vencidos en rojo | **Hecho** en back `feat/mejoras-02` (V28), sin publicar |
| 13 | [Empleado sin acceso al sistema](13-empleado-sin-acceso.md) | Alta | Terminado: rol y contraseña opcionales | **Hecho** en back `feat/mejoras-02`, sin publicar |
| 14 | [Códigos postales: autollenado de la dirección](14-codigos-postales.md) | Media | Terminado; sin el endpoint se captura a mano | **Hecho** en back `feat/mejoras-02` (V29): falta subir el catálogo con `POST codigos-postales/importar` |
| 15 | [Constancia de situación fiscal en clientes y proveedores](15-constancia-fiscal-clientes-proveedores.md) | Media | Terminado; opcional | **Hecho** en back `feat/constancia-fiscal` (V30), sin publicar |
| 16 | [Importación por lotes: pendientes](16-importacion-por-lotes-pendientes.md) | Media | **Publicado**; 16.1, 16.3, 16.4 y 16.5 hechos | Subir catálogo de CP (16.7); 16.6 pendiente |
| 17 | [«Ver detalle»: datos que faltan en las respuestas](17-ver-detalle-datos-faltantes.md) | Alta (17.1) / Media | Terminado: tarjeta de consulta en los 24 catálogos; omite lo que no llega | **Hecho** en back y front (1.7.1): las tarjetas usan los campos nuevos |
| 18 | [Lista de liquidaciones con ayudantes](18-liquidaciones-lista-con-ayudantes.md) | Media | Terminado; usa los ayudantes de la lista | **Hecho** en back y front (1.7.1): el totalizador usa `ayudantes` de la lista |
| 19 | [Medidor de reemplazo con el historial del anterior](19-medidor-reemplazo-con-historial.md) | Media | Terminado (1.8.4) | **Hecho** en back y front (1.8.4): bitácora con la cadena y gráfica unida |
| 20 | [Cliente registrado desde la liquidación](20-cliente-desde-liquidacion.md) | Media | Terminado (1.8.4): etiqueta y botón «Por completar»; pendiente de publicar en la API | **Hecho** en back (`productivo`, V31): campos, filtro `registroIncompleto=true` y aviso a quien edita Clientes |
| 21 | [Permisos por acción (ver, crear, editar, eliminar)](21-permisos-por-accion.md) | Alta | Empleados (1.8.2) y reporte en Roles (1.8.4); pendiente de publicar en la API | **Hecho** en back (`productivo`): 403 en Empleados y reporte `GET rol/reporte-permisos-incompletos`; otros módulos con una línea |
| 22 | [Caja como punto de venta](22-caja-punto-de-venta.md) | Media | Terminado (1.8.4): código de barras, crédito, cuadre y conteo guardado; pendiente de publicar en la API | **Hecho** en back (`productivo`, V33): `codigoBarras`, `liquidacion/cuadre`, `cliente/{id}/credito` y `conteoEfectivo`; falta usarlo en el front |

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
Última actualización: 2026-12-03 · versión del front 1.8.4
