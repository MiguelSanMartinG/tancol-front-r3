# 19 · Medidor de reemplazo con el historial del anterior (02-12)

## Qué pasa hoy

En la bitácora de un medidor, «Reiniciar / reemplazar» manda `POST medidores/reset` con `idMedidor` (A, el que se va),
`idMedidorReemplazo` (B, el nuevo) y `medicionAnterior` (última lectura de A, en litros). Después:

- A queda con `reemplazadoPor` y `fechaReemplazo`, ya no recibe lecturas y conserva su historial.
- B queda con `reemplazaA`.
- `GET bitacora-medicion?idMedidor=B` **solo trae las lecturas de B**. La bitácora de B arranca vacía: el historial de A
  solo se ve entrando a la bitácora de A con el enlace «Reemplaza a…».

## Qué se necesita

Que la bitácora del medidor de reemplazo **traiga también el historial del medidor al que reemplazó**, para ver la
serie completa del punto de medición en una sola pantalla.

### Regla de negocio

- La bitácora de B muestra sus lecturas **y las de A** (y, si A a su vez reemplazó a otro, las de ese, en cadena).
- Las lecturas de A siguen siendo de A: no se copian ni se mueven a B. Solo se **consultan** juntas.
- Las lecturas de A son de solo consulta en la bitácora de B (A ya no recibe lecturas).
- La bitácora de A no cambia: sigue mostrando solo lo suyo.
- El consumo **no se calcula a través del cambio**: la primera lectura de B no se resta de la última de A (son medidores
  físicos distintos). El corte lo marca la fecha del reemplazo.

### Endpoint

`GET bitacora-medicion?idMedidor={B}&incluirReemplazados=true`

- Con `incluirReemplazados=true`, regresa las lecturas de B y de toda la cadena de medidores que reemplazó, ordenadas
  por fecha. Sin el parámetro (o en `false`), responde igual que hoy, para no afectar a quien ya lo usa.
- Cada renglón ya trae `medidor { idMedidor, nombre, alias, … }`; con eso el front distingue de qué medidor es cada
  lectura. Agregar además:

```json
{
  "deMedidorAnterior": true,
  "fechaReemplazo": "2026-11-28T09:15:00"
}
```

- `deMedidorAnterior`: `true` si la lectura es de un medidor reemplazado (no de B).
- `fechaReemplazo`: cuándo se reemplazó el medidor de esa lectura (`null` en las de B).

### Opcional: el registro del cambio

Si el back guarda el reset como evento, regresarlo en la misma lista (o en `GET medidores/{B}`) para que el front dibuje
la línea del cambio:

```json
{
  "reemplazos": [
    { "idMedidorAnterior": "uuid", "nombreAnterior": "Medidor 3", "fecha": "2026-11-28T09:15:00", "medicionAnterior": 152340.5, "mensaje": "Se rompió" }
  ]
}
```

## En el front

Al llegar el parámetro, la bitácora de B:

- Pide `incluirReemplazados=true`.
- Muestra las lecturas de A en gris con una etiqueta «Medidor anterior: A» y una línea divisoria «Reemplazo · fecha».
- No permite editar las lecturas de A.
- La gráfica de flujo de volumen une la serie de A y de B del mismo punto de medición.

## Alternativa mientras tanto

El front podría pedir por separado `GET bitacora-medicion?idMedidor=A` (siguiendo `reemplazaA`) y unir las listas. Funciona
para un solo reemplazo, pero en cadenas son varias llamadas y la paginación o los filtros de fecha no salen bien. Se
prefiere resolverlo en el back.

## Dónde está el código del front

- Bitácora y reemplazo: `src/app/dashboard/modules/medidores/bitacora/bitacora.component.ts` (`cargarBitacora`, `resetForm`)
- Servicio: `src/app/dashboard/modules/medidores/services/bitacora-medicion.api.service.ts`
- Gráfica: `src/app/dashboard/modules/medidores/flujo/flujo-volumen.component.ts`

## Estado en el back (2026-12-02)

**Hecho** y publicado en `productivo`; probado en local con una cadena de tres medidores.

- `GET bitacora-medicion?idMedidor={B}&incluirReemplazados=true` trae las lecturas de B y de toda la cadena (corta ciclos,
  máximo 50), en una sola consulta y ordenadas por fecha. Cada renglón trae `deMedidorAnterior` y `fechaReemplazo`
  (`null` en las de B). Sin el parámetro, o en `false`, la respuesta no cambia (ni siquiera aparecen los campos nuevos).
- El consumo se guarda al capturar cada lectura y solo contra lecturas del mismo medidor: la primera de B nunca resta la
  última de A.
- **Opcional hecho:** `GET medidores/{B}` trae `reemplazos: [{ idMedidorAnterior, nombreAnterior, fecha,
  medicionAnterior, mensaje }]`, del más reciente al más antiguo. `fecha` es la `fechaReemplazo` del anterior,
  `medicionAnterior` su lectura de cierre y `mensaje` sale del comentario de esa lectura («Cierre por reemplazo: …»).
  Solo en `GET medidores/{id}`; las listas no lo traen.

## Estado en el front (2026-12-03, versión 1.8.4)

**Hecho.** La bitácora pide `incluirReemplazados=true`: las lecturas de la cadena salen en gris con «Medidor anterior: …»
y no se pueden editar; la sugerencia de lectura inicial y «lectura de hoy» solo usan las del medidor actual. Arriba se
listan los `reemplazos` (fecha, lectura de cierre y motivo). En la gráfica de flujo, elegir un medidor suma su cadena.
