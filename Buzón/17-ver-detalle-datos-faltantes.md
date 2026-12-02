# 17 · «Ver detalle»: datos que faltan en las respuestas (01-12)

Desde la versión 1.6.0 del front, el botón «Ver detalle» (ojo) de cada catálogo abre una **tarjeta de solo consulta** con
todos los datos del registro, ordenados por secciones. La tarjeta se arma con la respuesta del `GET` de cada catálogo.

Algunos datos no se pueden mostrar porque la respuesta no los trae. Este documento lista qué falta y cómo lo espera el
front. Todos son **campos nuevos en respuestas que ya existen**, salvo 17.6, que es un `GET` nuevo. No cambia ningún
request.

## Resumen

| # | Catálogo | Qué falta | Prioridad | Estado |
|---|----------|-----------|-----------|--------|
| 17.1 | Empleados | `fechaNacimiento` en `GET empleados/:id` | **Alta** (riesgo de sobrescribir el dato) | Pendiente |
| 17.2 | Medidores | Medidor padre en `GET medidores/:id` | Media | Pendiente |
| 17.3 | Departamentos y tipos de empleado | Forma fija de `empleados[]` | Media | Pendiente |
| 17.4 | Categorías de productos Tancol | Forma fija de `productoList[]` | Baja | Pendiente |
| 17.5 | Roles | Permisos en `GET rol/:id`; fechas y estado | Baja | Pendiente |
| 17.6 | Insumos | Departamentos con acceso al insumo (whitelist) | Media | Pendiente |
| 17.7 | Módulos | `createdAt`, `updatedAt` y `enabled` | Baja | Pendiente |

Mientras no llegue un campo, la tarjeta lo omite o muestra «—». No se rompe nada si el back tarda.

---

## 17.1 Empleados: fecha de nacimiento (prioridad alta)

**Qué pasa hoy:** `POST empleados` y `PUT empleados/:id` **sí reciben** `fechaNacimiento`, pero `GET empleados/:id` (y la
lista) **no la regresan**.

**Por qué es alta:** al editar un empleado, el formulario no tiene la fecha guardada y la llena con la de hoy. Si el
usuario guarda sin corregirla, **se sobrescribe la fecha de nacimiento real**.

**Qué se necesita:** agregar a la respuesta del empleado:

```json
{ "fechaNacimiento": "1990-05-14" }
```

- Formato `AAAA-MM-DD`, o `null` si no la tiene.
- Revisar si hay empleados a los que ya se les sobrescribió (por ejemplo, fecha de nacimiento igual a la fecha de
  alguna edición). El front no puede detectarlo.

**En el front:** al llegar el campo, el formulario de edición lo carga y la tarjeta lo muestra en «Datos generales». Ese
ajuste del front es menor y se hace al confirmar el campo.

## 17.2 Medidores: medidor padre

**Qué pasa hoy:** `GET medidores/:id` trae los hijos, pero no a quién pertenece el medidor. El front lo busca en la lista
completa de medidores; si la lista no está cargada, hace una llamada extra a `GET medidores`.

**Qué se necesita:** en `GET medidores/:id`:

```json
{ "medidorPadre": { "id": "uuid", "nombre": "Medidor general", "alias": "MG" } }
```

`null` si es raíz (no tiene padre).

## 17.3 Departamentos y tipos de empleado: forma de `empleados[]`

**Qué pasa hoy:** `GET departamentos/:id` y `GET tipo-empleado/:id` traen `empleados`, pero sin una forma definida.
La tarjeta solo muestra **cuántos** son, porque no se sabe qué campo trae el nombre.

**Qué se necesita:** que cada elemento traiga al menos:

```json
{ "idEmpleado": "uuid", "nombre": "Juan", "apellidoPaterno": "Pérez", "apellidoMaterno": "López", "enabled": true }
```

Con eso la tarjeta muestra la lista de empleados por nombre. Si ya viene así, basta con confirmarlo.

## 17.4 Categorías de productos Tancol: forma de `productoList[]`

**Qué pasa hoy:** `GET categoria-nuestros-productos/:id` trae `productoList` sin forma definida. El front supone que cada
elemento trae `nombre`.

**Qué se necesita:** confirmar o asegurar al menos:

```json
{ "idProductoComercial": "uuid", "nombre": "Líquido 20L", "alias": "L20", "enabled": true }
```

## 17.5 Roles: permisos, fechas y estado

**Qué pasa hoy:** `GET rol/:id` solo trae `{ id, name }`. Para mostrar los permisos, la tarjeta hace una segunda llamada a
`GET Profile?idRole=` (la misma que usa la pantalla de permisos). Funciona; esto es para ahorrar esa llamada.

**Qué se necesita (opcional):**

```json
{
  "id": "uuid",
  "name": "Chofer",
  "enabled": true,
  "createdAt": "2026-01-21T11:24:00",
  "updatedAt": "2026-03-02T09:10:00",
  "permisos": [
    { "idModulo": "uuid", "modulo": "Clientes", "ver": true, "crear": true, "editar": false, "eliminar": false }
  ]
}
```

Si solo se agregan `createdAt`, `updatedAt` y `enabled`, la tarjeta ya muestra las fechas y el estado. Los permisos
pueden seguir saliendo de `Profile?idRole=`.

## 17.6 Insumos: departamentos con acceso (whitelist)

**Qué pasa hoy:** «Asignar departamentos» manda `POST whitelist-insumo/asignacion-departamento`, que agrega el insumo a los
empleados de esos departamentos. No hay forma de consultar **a qué departamentos o empleados ya se asignó** un insumo, así
que la tarjeta no lo puede mostrar (y el diálogo de asignación siempre abre vacío).

**Qué se necesita:** un `GET` nuevo:

`GET whitelist-insumo/producto/{idProducto}`

```json
{
  "idProducto": "uuid",
  "departamentos": [
    { "idDepartamento": "uuid", "nombre": "Producción", "empleadosConAcceso": 8, "empleadosTotales": 10 }
  ],
  "empleados": [
    { "idEmpleado": "uuid", "nombreCompleto": "Juan Pérez López", "departamento": "Producción" }
  ]
}
```

- `departamentos`: los que tienen al menos un empleado con acceso al insumo, con cuántos de sus empleados lo tienen.
- `empleados`: puede omitirse si es pesado; con `departamentos` es suficiente para la tarjeta.
- Si la whitelist está apagada (`usarWhitelist = false`), regresar las listas vacías. El front avisa que todos tienen
  acceso.

**En el front:** la tarjeta mostrará una sección «Acceso por departamento». El diálogo de asignación también podrá abrir
con los departamentos que ya tienen el insumo.

## 17.7 Módulos: fechas y estado

**Qué pasa hoy:** `GET modulos/:id` trae `{ idModulo, name, parent, ruta }`.

**Qué se necesita (opcional):** agregar `createdAt`, `updatedAt` y `enabled`, igual que los demás catálogos, para el pie
de la tarjeta («Creado / Actualizado») y el estado.

---

## Lo que no se pide al back

| Dato | Por qué |
|------|---------|
| Comisiones de productos Tancol | Ya existe `GET tabla-comisiones`. El front las puede mostrar filtrando por `productoId`. |
| Archivo de la constancia fiscal (clientes y proveedores) | Ya existe `GET cliente\|proveedor/documentos/archivo/{fileName}` (buzón 15). El front puede agregar la vista previa. |
| Precio de insumos | Los insumos no tienen precio en el sistema; no es un dato faltante. |
| Estado activo en tipo de cliente, unidades de medida y fuera de especificación | Esos catálogos no manejan estado. |

## Dónde está el código del front

- Tarjeta compartida: `src/app/shared/components/tarjeta-detalle/`
- Cada catálogo arma sus secciones en `seccionesDetalle`, dentro de su `editar.component.ts` (Clientes:
  `cliente/detalle/detalle.component.ts`).
