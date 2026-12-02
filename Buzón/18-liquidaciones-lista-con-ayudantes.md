# 18 · Lista de liquidaciones con ayudantes (01-12)

La lista de Liquidaciones tiene un **totalizador de venta por ruta y por chofer**, debajo de la tabla. Junto a cada chofer
se muestran sus **ayudantes**.

## Qué pasa hoy

`GET liquidacion/page` regresa por renglón `ruta` y `chofer`, pero **no los ayudantes**. Para mostrarlos, el front pide el
detalle de cada liquidación filtrada (`GET liquidacion/{id}`, de 4 en 4 y hasta 150) y los toma de
`totalizados[].choferes[].ayudantes[].empleado`.

Con rangos de fechas grandes son muchas llamadas, y después de 150 liquidaciones los ayudantes quedan incompletos.

## Qué se necesita

Agregar a cada renglón de `GET liquidacion/page` la lista de ayudantes de la liquidación, sin repetir:

```json
{
  "idLiquidacion": "uuid",
  "folio": "TRS-26-01625",
  "chofer": { "idEmpleado": "uuid", "nombre": "Luis Armando", "apellidoPaterno": "Tudón", "apellidoMaterno": "Cedillo", "nombreUsuario": "028" },
  "ayudantes": [
    { "idEmpleado": "uuid", "nombre": "Luis Oziel", "apellidoPaterno": "Osorio", "apellidoMaterno": "Izaguirre" }
  ]
}
```

- Mismo formato que `chofer`. Lista vacía (`[]`) si no hubo ayudantes.
- Si la liquidación tiene más de un chofer, pueden venir todos los ayudantes juntos; el front los agrupa con el chofer
  del renglón.
- **Nombres:** en algunos empleados el nombre trae espacios al final (p. ej. `"Luis Armando "`). El front ya lo tolera,
  pero conviene limpiarlos al guardar.

## En el front

Cuando llegue `ayudantes` en la lista, el totalizador deja de pedir el detalle de cada liquidación y usa ese campo. El PDF
del totalizador también los incluye.

Archivo: `src/app/dashboard/modules/liquidacion/principal/principal.component.ts` (`cargarAyudantes`).

## Estado en el back (2026-12-01)

**Hecho** y publicado en `productivo`. Cada renglón de `GET liquidacion/page` trae `ayudantes[]` (sin repetir, `[]` si no
hubo), cargados con una sola consulta por página. Los nombres del chofer y de los ayudantes salen recortados. Falta el
ajuste del front para dejar de pedir el detalle de cada liquidación.

## Estado en el front (2026-12-02, versión 1.7.1)

**Hecho.** El totalizador y su PDF toman `ayudantes[]` de cada renglón de la lista. Ya no se pide el detalle de cada
liquidación ni existe el límite de 150.
