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
