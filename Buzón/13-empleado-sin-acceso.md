# 13. Empleado sin acceso al sistema (rol y contraseña opcionales)

**Pantalla:** Catálogos → Empleados → Crear / Editar → pestaña **Acceso**.
**Estado en el front:** terminado (29-11). **Necesita al backend**: hoy crear un empleado sin rol o sin contraseña probablemente falla.

## Por qué
No todos los empleados usan el sistema (choferes, ayudantes, personal de planta). Se deben poder registrar con sus datos de RH sin darles rol ni contraseña.

## Lo que manda el front

### `POST empleados` (crear)
| Campo | Antes | Ahora |
|-------|-------|-------|
| `idRol` | número, obligatorio | número **o `null`** |
| `password` | texto, obligatorio | **se omite** si no se captura |

### `PUT empleados/:id` (editar)
| Campo | Antes | Ahora |
|-------|-------|-------|
| `idRol` | número, obligatorio | número **o `null`** (el usuario puede quitar el rol con la «x») |
| `password` | se omite si está vacía (ya era así) | sin cambio: se omite si está vacía |

Si se escribe contraseña, el front valida que coincida con «Confirmar contraseña». No exige rol junto con la contraseña ni al revés.

## Reglas que necesita el backend
1. **Crear sin rol y sin contraseña**: guardar el empleado y no crear credenciales de acceso (o crearlas deshabilitadas).
2. **Login**: un empleado sin rol **o** sin contraseña no puede iniciar sesión. Responder `401` con un mensaje claro, p. ej. «Este empleado no tiene acceso al sistema».
3. **Dar acceso después** (editar): con `idRol` y `password` se habilita el acceso. Si el empleado ya tenía contraseña y solo se le asigna rol, conserva la contraseña guardada.
4. **Quitar acceso** (editar con `idRol: null`): el empleado deja de poder iniciar sesión; **no** borrar su contraseña ni su historial.
5. En el PUT el front siempre manda `idRol` (número o `null`); `null` significa «sin rol».
6. Las consultas que usan `role` del empleado (permisos, notificaciones por rol, `mis-permisos`) deben tolerar `role: null` en la respuesta de `GET empleados/:id` y en el listado.

## Respuesta que espera el front
`GET empleados/:id` → `role: { id, name } | null`. El front ya lee `resp.role?.id`, así que `null` funciona.

## Para probar (cuando esté en el back)
- Crear un empleado sin rol ni contraseña → 201.
- Iniciar sesión con ese empleado → 401 con el mensaje.
- Editarlo y asignarle rol + contraseña → puede iniciar sesión.
- Quitarle el rol → ya no puede iniciar sesión.

## Código del front
`src/app/dashboard/modules/empleados/registrar/registrar.component.ts`, `editar/editar.component.ts`, `form/form.component.html` (pestaña Acceso) y `services/dtos/empleado.create.dto.ts` (`idRol: number | null`).

## Estado en el backend (29-11)
Hecho en back `feat/mejoras-02`, sin publicar. Probado en local:
- Se crea sin rol ni contraseña (`201`).
- El login responde `401` con «Este empleado no tiene acceso al sistema.».
- Al darle rol y contraseña, ya entra.
- Al quitarle el rol, ya no entra y conserva su contraseña.
- Si se le vuelve a dar el rol sin escribir contraseña, entra con la que tenía.
- El administrador conserva el acceso aunque no tenga rol.
