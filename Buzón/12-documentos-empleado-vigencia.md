# 12. Documentos del empleado: vigencia y aviso de vencimiento

**Pantalla:** Catálogos → Empleados → Crear / Editar → pestaña **Documentos**.
**Estado en el front:** terminado (29-11). Usa los campos que ya existen (`fecha`, `fechaVigencia`); falta la notificación.

## Qué hace la pantalla
- Lista de los 12 documentos a la izquierda; a la derecha el archivo (vista previa del PDF o la imagen) y sus datos.
- **Todos** los documentos tienen ahora: fecha de emisión (en IMSS y Contrato se llama «Fecha de inicio»), la casilla **«Tiene vigencia»** y, solo si está marcada, la **fecha de vigencia** (obligatoria en ese caso).
- Colores en la lista: gris sin archivo · verde con palomita cargado · **ámbar por vencer** (30 días o menos) · **rojo vencido** (la fecha de vigencia ya pasó).

## Lo que cambia en los datos
| Campo | Antes | Ahora |
|-------|-------|-------|
| `documentos[].fecha` | Solo INE, IMSS y Contrato | Todos los documentos |
| `documentos[].fechaVigencia` | INE, IMSS, Contrato, Licencia y Antecedentes | Todos; `null` si no tiene vigencia |

No hay campo `tieneVigencia`: el front lo deduce (`fechaVigencia != null`). **Verificar que el backend acepte y guarde `fecha` y `fechaVigencia` en cualquier tipo de documento** (si hoy los descarta por tipo, quitar esa regla).

## Notificación que falta (backend)
Nuevo tipo **`DOCUMENTO_EMPLEADO_VIGENCIA`**, activable por rol en Configuración → Roles de empleados → Permisos.

| Cuándo | Texto de `mensaje` |
|--------|--------------------|
| 30 días antes de `fechaVigencia` (una vez) | `El documento INE de Ana López vence en 30 días, el 18/12/2026.` |
| El día que vence (una vez) | `El documento INE de Ana López venció el 18/11/2026.` |

- Título sugerido: «Documento por vencer» / «Documento vencido».
- Mandar **`empleadoId`** en la notificación: el front abre el empleado directo en la pestaña Documentos (`empleados/actualizar/:id?tab=documentos`).
- Generarla con la misma tarea diaria que ya manda `VIGENCIA_EMPLEADO_POR_VENCER`.
- No repetir el aviso si el documento se reemplaza con una vigencia nueva y vuelve a quedar vigente.

## Código del front
`src/app/dashboard/modules/empleados/form/` (`datos-rh.ts`: `DOCUMENTOS`, `estadoVigencia`, `DIAS_POR_VENCER`) y `src/app/core/services/notificaciones.service.ts` (`TIPO_DOCUMENTO_EMPLEADO_VIGENCIA`).

## Estado en el backend (29-11)
Hecho en back `feat/mejoras-02` (V28), sin publicar:
- `fecha` y `fechaVigencia` se guardan en todos los tipos de documento.
- Aviso `DOCUMENTO_EMPLEADO_VIGENCIA` con los textos y títulos pedidos, en la tarea diaria de las 8:00. El aviso por vencer dice los días que faltan realmente (por ejemplo «vence en 25 días»).
- Se avisa una vez por documento, vigencia y etapa (por vencer o vencido). Si se reemplaza el documento con una vigencia nueva, se avisa de nuevo cuando corresponda.
- Las notificaciones traen `empleadoId`.
- **Ojo:** el primer día después de publicar se avisará una vez de todos los documentos que ya estén vencidos.
