# 16 · Importación por lotes: pendientes (01-12)

La importación por lotes ya está publicada en back (`productivo` `c7b3e21`) y front (`main` `28970dc`). Funciona en:
- clientes;
- proveedores;
- insumos;
- inventario inicial;
- almacenes;
- sistemas de almacenamiento;
- tipos de cliente;
- tipos de proveedor.

Cada uno manda 500 filas por llamada. La casilla «Actualizar existentes» viene apagada por defecto y no aparece en
inventario inicial.

Endpoints: `POST <módulo>/importacion` y, donde hay llave única, `POST <módulo>/importacion/existentes`.

Lo que sigue quedó pendiente para revisar después.

## Pendientes

| # | Pendiente | Dónde | Quién |
|---|-----------|-------|-------|
| 16.1 | **Desplegar back y front juntos**, primero el back. El front nuevo llama a endpoints que solo existen en el back nuevo. | Producción | Despliegue |
| 16.2 | **Prueba en producción** con un Excel chico (unas 10 filas) en un módulo, por ejemplo tipos de cliente. Hay que probarlo dos veces: sin la casilla, y luego con «Actualizar existentes». | Producción | Julio |
| 16.3 | **Exportar en compras sale con columnas de almacenes.** Órdenes, solicitudes y recepciones de compra exportan con la configuración copiada de almacenes (id, nombre, estado). Hay que darles sus propias columnas. | Front: `orden-compra`, `solicitud-compra`, `recepcion-compra` (`principal.component.ts`, `configurationImport.columns`) | Front |
| 16.4 | **El alta de sistemas de almacenamiento no guarda el departamento.** El mapper lo descarta. La importación sí lo guarda. | Back: alta de `sistemas-almacenamiento` (mapper del RequestDTO) | Back |
| 16.5 | **Proveedores sin días de crédito.** `ProveedorRequestDTO` no tiene `diasDeCredito`, aunque la tabla tiene la columna. Por eso la columna se quitó del importador. Hay que decidir si se agrega al DTO, al alta y al importador. | Back y front de proveedores | Decisión de Julio |
| 16.6 | **Importar compras o inventario por Excel.** Se quitó el botón «Importar» de inventario, órdenes, solicitudes y recepciones de compra, porque importaba almacenes y fallaba. Si se quiere importar documentos con partidas, es una función nueva por diseñar. | Front y back | Decisión de Julio |
| 16.7 | **Catálogo de códigos postales** (del punto 14): subir el ZIP de Correos de México con `POST codigos-postales/importar` (solo admin) después del despliegue. | Producción | Admin |

## Reglas que quedaron en la importación (referencia)

- **Existentes:** el nombre o la llave se compara sin mayúsculas y sin espacios a los lados, ignorando los registros borrados. Sin la casilla, los existentes se **omiten**. Con la casilla, se **mezclan**: solo cambian los campos que traen dato, una celda vacía no borra nada y la llave (el nombre) nunca cambia.
- **Inventario inicial:** la llave es almacén+producto. Un registro que ya existe siempre se omite, para no tocar existencias que ya cambiaron por movimientos.
- **Insumos:** un nombre que pertenece a un insumo borrado da error, porque la base no deja repetirlo.
- **Errores:** cada fila con error trae su motivo y se puede descargar en Excel. Una fila con error no detiene el resto del lote. Un lote de más de 1000 filas se rechaza con 409.
