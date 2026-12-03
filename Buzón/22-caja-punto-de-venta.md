# 22 · Caja de liquidación como punto de venta: lo que necesita el back (03-12)

La caja (propuesta) ya funciona como un autocobro: primero la ruta, luego el cliente, tocar un producto lo agrega al
carrito, atajos de teclado, lector de códigos, modo kiosko y conteo de efectivo (versión 1.8.3). Estas mejoras necesitan
datos o endpoints del back.

## 22.1 Código de barras por producto (Media)

Hoy el lector busca el producto por **alias o nombre**. Para escanear el código real del envase:

- Campo `codigoBarras` (texto, único, opcional) en los productos Tancol (`producto-comercial`), en el alta, la edición
  y en `GET producto-comercial` (la lista que usa la liquidación).
- El front lo agrega a la búsqueda del lector sin más cambios.

## 22.2 Cuadre en vivo de la ruta (Alta)

Comparar, mientras se captura, lo que llevaba el vehículo contra lo vendido y lo que regresó:

`GET liquidacion/cuadre?idRuta={id}&fecha=AAAA-MM-DD`

```json
{
  "productos": [
    { "idProducto": "uuid", "nombre": "Liquido 20L", "salida": 120, "regreso": 8, "mermas": 2 }
  ]
}
```

- `salida`: lo cargado en el vehículo ese día (salidas de producto / bitácora de ventas).
- `regreso` y `mermas`: lo que volvió y lo roto.
- El front muestra por producto: salida − regreso − mermas − vendido en el carrito, y avisa si no cuadra.

## 22.3 Saldo y límite de crédito del cliente (Media)

Al cobrar a **Crédito**, mostrar si el cliente aún tiene crédito disponible:

`GET cliente/{id}/credito` → `{ "limite": 5000, "saldo": 3200, "disponible": 1800, "vencido": 0 }`

- El front avisa (sin bloquear) si la venta supera el disponible o si hay saldo vencido.

## 22.4 Guardar el conteo de efectivo (Baja)

El front ya cuenta billetes y monedas y calcula la diferencia contra el «Total a liquidar», pero no se guarda. Para
dejar constancia del cierre:

- Campo `conteoEfectivo` en la liquidación: `{ "denominaciones": { "500": 1, "100": 2 }, "total": 700, "diferencia": 2 }`
  en `POST/PUT liquidacion` y en `GET liquidacion/{id}`.
- Opcional: que aparezca en el PDF de la liquidación.

## En el front (hecho en 1.8.3)

- Pantalla inicial de ruta (tarjetas con chofer, vehículo y bloque) y bloqueo de la captura sin ruta.
- Modo kiosko sin títulos: ruta · personal · fecha · hora.
- Cliente primero (clientes de la ruta arriba, botón «Público general»); tocar un producto lo agrega o suma una pieza;
  − / + en cada línea; etiqueta «Precio especial».
- Atajos: F2 buscar producto, F3 cliente, 1–9 destacados, + / − última línea, F9 liquidar, Esc cancelar edición.
- Lector de códigos (por alias o nombre hasta que exista 22.1).
- Conteo de efectivo con diferencia (sin guardar hasta 22.4).

## Estado en el back (03-12): hecho en `productivo` (V33)

- **22.1** `codigoBarras` en `producto-comercial` (alta, edición, lista y por id; también en la búsqueda de `/page`).
  Repetido → 409 «El código de barras X ya está asignado a otro producto».
- **22.2** `GET liquidacion/cuadre?idRuta=&fecha=` con el contrato de arriba, ordenado por nombre. Sale de la bitácora
  de ventas de ese día: `salida` = `cantidad_salida`, `regreso` = `cantidad_llegada` (sin llegada cuenta 0) y `mermas`
  = mermas registradas de los trayectos de la ruta (por persona y por máquina).
- **22.3** `limiteCredito` en el cliente y `GET cliente/{id}/credito`. Sin límite, `limite` y `disponible` llegan en
  `null`. **Ojo:** no existe registro de abonos/cobranza. `saldo` es la suma de ventas a `CREDITO` (partidas no
  canceladas de liquidaciones `FINALIZADA`) de los últimos 90 días (`tancol.credito.ventana-dias`); `vencido` es lo
  que pasó de `fecha + diasDeCredito`. Hasta que haya abonos, tómalo como aviso, no como saldo real.
- **22.4** `conteoEfectivo` en `POST/PUT liquidacion` y `GET liquidacion/{id}`. Las denominaciones en 0 se quitan; si
  no llega `total`, se calcula. Un `PUT` sin `conteoEfectivo` conserva el guardado. Aún no va en el PDF.

## Estado en el front (2026-12-03, versión 1.8.4)

Hecho: Campo «Código de barras» en Productos Tancol y en el lector; «Límite de crédito» en Clientes y aviso de crédito en la caja; «Cuadre de la ruta»; `conteoEfectivo` en `POST/PUT liquidacion` y se carga al abrir.

**Ojo:** al 03-12 la API de producción aún no lo tiene: `filter_registroIncompleto` da «Invalid filter», `liquidacion/cuadre`
y `rol/reporte-permisos-incompletos` responden 400 y `producto-comercial` no trae `codigoBarras`. Falta publicar la rama
`productivo` del back.
