# 21 · Respetar los permisos por acción (ver, crear, editar, eliminar) (03-12)

## Qué pasa hoy

Cada rol tiene por módulo `canRead`, `canWrite`, `canUpdate` y `canDelete`. El front solo los usaba para mostrar u ocultar
el módulo: con cualquiera de los cuatro, el usuario podía registrar, editar y eliminar. Se reportó en Empleados: un rol
de **solo lectura** pudo registrar datos.

## En el front (1.8.2)

- Nuevo `PermisosModuloService` y regla en el guard de rutas: `crear`/`registrar` piden `canWrite`, `actualizar`/`editar`
  piden `canUpdate`. Sin permiso regresa a la tabla con el aviso «Tu rol no tiene permiso…».
- **Empleados** ya lo respeta: sin `canWrite` no hay «Registrar»; sin `canUpdate` no hay Editar, Metas ni Revisar
  metas; sin `canDelete` no hay Eliminar ni selección múltiple.
- Los demás módulos se irán sumando (`MODULOS_CON_PERMISO_POR_ACCION`) después de revisar que los roles tengan bien
  marcados sus permisos, para no dejar sin acceso a quien hoy captura con un rol de «solo ver».

## Qué se necesita del back

El front solo oculta botones y bloquea pantallas; la API sigue aceptando todo. Para que el permiso sea real:

- `POST` del módulo → 403 si el rol no tiene `canWrite`.
- `PUT`/`PATCH` → 403 sin `canUpdate`.
- `DELETE` (y desactivar) → 403 sin `canDelete`.
- Respuesta: `{ "status": 403, "message": "Tu rol no tiene permiso para …" }`; el front la muestra tal cual.
- Empezar por Empleados (`empleados`), luego el resto de catálogos.
- Un reporte de los roles que tienen `canRead` sin `canWrite` pero que sí han creado registros ayudaría a corregir
  los roles antes de activar la regla en todos los módulos.

## Estado en el back (03-12): hecho en `productivo`

- **Empleados** ya responde 403 `{ "status": 403, "message": "Tu rol no tiene permiso para registrar en Empleados." }`
  (`registrar` / `editar` / `eliminar`): `POST` sin `canWrite`, `PUT`/`PATCH` sin `canUpdate`, `DELETE` y rutas de
  activar/desactivar sin `canDelete`. Los `GET` no se revisan. El usuario `admin` siempre pasa.
- El módulo se reconoce como en el front: por el último segmento de `ruta_modulo` (o por nombre).
- Para sumar otro módulo: una línea en su controlador, `@PermisoModulo(value = "clientes", nombre = "Clientes")`.
- Reporte: `GET rol/reporte-permisos-incompletos` → `[{ rolId, rol, moduloId, modulo, rutaModulo, canRead, canWrite,
  canUpdate, canDelete, falta: ["registrar","editar","eliminar"], empleadosActivos }]`. No se puede saber quién creó
  cada registro (las tablas solo guardan fechas), así que lista los roles con permisos incompletos y cuántos empleados
  activos tienen, para revisarlos antes de activar más módulos.

## Estado en el front (2026-12-03, versión 1.8.4)

Hecho: Botón «Permisos incompletos» en Roles con `GET rol/reporte-permisos-incompletos`.

**Ojo:** al 03-12 la API de producción aún no lo tiene: `filter_registroIncompleto` da «Invalid filter», `liquidacion/cuadre`
y `rol/reporte-permisos-incompletos` responden 400 y `producto-comercial` no trae `codigoBarras`. Falta publicar la rama
`productivo` del back.
