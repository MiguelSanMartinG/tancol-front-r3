# 20 · Cliente registrado desde la liquidación: marca y aviso (03-12)

## Qué pasa hoy

En la liquidación (y en la caja), si el cliente no existe, el campo Cliente ofrece «Registrar cliente». Se da de alta con
solo el nombre comercial, la ruta y la fecha, tipo de pago CONTADO y `comentario: 'CREADO DESDE LIQUIDACION'`. Nadie se
entera y el registro se queda incompleto (sin teléfono, dirección, datos fiscales…).

## Regla de negocio

- Todo cliente creado desde la liquidación queda **marcado como «por completar»**.
- Al crearse, **llega una notificación solo a los usuarios cuyo rol tiene permiso en el módulo Clientes** (al menos
  `canUpdate`, porque son quienes lo completan). No llega a quien no tiene acceso a Clientes.
- La marca se apaga cuando alguien guarda el cliente desde Clientes (editar).

## Qué se necesita

### 1. Campos nuevos en el cliente

| Campo | Tipo | Notas |
|---|---|---|
| `origenRegistro` | `'CATALOGO' \| 'LIQUIDACION' \| 'IMPORTACION'` | Se guarda al crear; no cambia después. Por defecto `CATALOGO`. |
| `registroIncompleto` | boolean | `true` al crear desde la liquidación. El `PUT cliente/{id}` lo recibe (el front manda `false` al guardar desde Clientes). |

- `POST cliente` y `PUT cliente/{id}` los aceptan; `GET cliente/{id}`, la lista y `GET cliente/page` los regresan.
- Clientes que ya existen con `comentario = 'CREADO DESDE LIQUIDACION'`: marcarlos `origenRegistro = 'LIQUIDACION'` y
  `registroIncompleto = true` (migración). Mientras no llegue el campo, el front usa ese comentario como marca.
- Filtro en `GET cliente/page`: `registroIncompleto=true`, para una vista «Por completar».

### 2. Notificación `CLIENTE_POR_COMPLETAR`

Al crear un cliente con `origenRegistro = 'LIQUIDACION'`, generar una notificación por cada usuario cuyo rol tenga
`canUpdate` en el módulo Clientes:

```json
{
  "tipo": "CLIENTE_POR_COMPLETAR",
  "titulo": "Cliente por completar",
  "mensaje": "Se registró el cliente Abarrotes Lupita desde la liquidación de la ruta RP-05 (por Ana López). Completa sus datos.",
  "clienteId": "uuid"
}
```

- Darlo de alta como tipo en el catálogo de notificaciones, para poder activarlo por rol como los demás.
- La liquidación puede no tener folio todavía al crear el cliente (se crea antes de guardar): basta la ruta y quién lo
  registró.

## En el front (hecho en 1.8.2)

- La liquidación y la caja mandan `origenRegistro: 'LIQUIDACION'` y `registroIncompleto: true` al registrar el cliente.
- La tabla de Clientes muestra la etiqueta **«Por completar»** junto al nombre.
- Al guardar desde Clientes se manda `registroIncompleto: false`.
- La notificación `CLIENTE_POR_COMPLETAR` lleva a «Completar cliente» (`clientes/actualizar/{clienteId}`).

Archivos: `liquidacion/form/form.component.ts` (`registrarCliente`), `cliente/principal`, `cliente/editar`,
`core/services/notificaciones.service.ts`.

## Estado en el back (03-12): hecho en `productivo`

- `POST cliente` acepta `origenRegistro` (`CATALOGO` por defecto) y `registroIncompleto`; si el origen es `LIQUIDACION`
  y no llega la marca, queda en `true`. El `PUT` ignora `origenRegistro` y solo cambia la marca si viene.
- `GET cliente/{id}`, la lista y `GET cliente/page` regresan los dos campos. Filtro: `registroIncompleto=true`
  (también `filter_registroIncompleto`).
- Migración V31: columnas nuevas y los clientes con `comentario = 'CREADO DESDE LIQUIDACION'` quedan
  `LIQUIDACION` / por completar. Las importaciones quedan con origen `IMPORTACION`.
- Aviso `CLIENTE_POR_COMPLETAR` con `clienteId`. Le llega a quien tenga el tipo activo en su rol, lea Notificaciones
  y tenga `canUpdate` en Clientes. V31 lo activa para los roles que ya cumplen eso; se apaga por rol como los demás.
  Mensaje: «Se registró el cliente X desde la liquidación de la ruta RP-05 (por Ana López). Completa sus datos.»
- Si el aviso falla, el cliente se crea igual.

## Estado en el front (2026-12-03, versión 1.8.4)

Hecho: Botón «Por completar» en Clientes (`filter_registroIncompleto=true`).

**Ojo:** al 03-12 la API de producción aún no lo tiene: `filter_registroIncompleto` da «Invalid filter», `liquidacion/cuadre`
y `rol/reporte-permisos-incompletos` responden 400 y `producto-comercial` no trae `codigoBarras`. Falta publicar la rama
`productivo` del back.
