# 8. Cambios solo de front (no requieren backend)

Referencia para saber qué cambió en la interfaz sin tocar la API.

- Tablas: contenido alineado a la izquierda, encabezado en color, «Buscar en tabla», hover en filas, acciones 8 % más pequeñas; en Inventario diario y Confirmación la columna de acciones queda fija a la derecha.
- Formularios: marcas de obligatorio, Guardar se habilita al completar, «Actualizar» al editar, «Cancelar» con confirmación, márgenes responsivos.
- Diálogo único para eliminar; arrastrar y soltar archivos; selector de imagen.
- Menú lateral en íconos que despliega los módulos al pasar el cursor; Dashboard en el menú; Novedades y Cerrar sesión abajo.
- Barra superior delgada y translúcida, búsqueda global con Ctrl K, botón de modo oscuro.
- Inicio de secciones: «Buscar módulo», favoritos arriba sin repetirse, conteo en pastilla, tarjetas del mismo alto.
- Márgenes y títulos iguales en todas las pantallas.
- Esqueletos de carga en lugar de la pantalla «Cargando…»; al guardar se bloquean los clics.
- Buscador dentro de todas las listas que vienen de catálogos.
- Celdas editables con cuadro de captura (Bitácora, Inventario diario).
- Aviso de novedades por versión (`src/app/core/version/changelog.ts`).
- Correcciones de ortografía.
- Eliminar varios registros a la vez en los 25 catálogos (02-12): casilla en la columna 1 (y «seleccionar todos» en el
  encabezado) y panel lateral con la lista para quitar registros antes de eliminar. Usa el mismo `DELETE` de cada
  catálogo, uno por uno; los que el back rechace (p. ej. 409 por estar en uso) se quedan en la lista con su mensaje,
  así que conviene que esos errores traigan un `message` claro. En Empleados desactiva, como el botón individual.
- Plantilla de importación (02-12) en los 8 catálogos con importar: Excel con hoja de instrucciones, encabezados que reconoce el
  importador (obligatorios con *), listas desplegables con los valores registrados (tipos de cliente, rutas, opciones
  fijas) y mensaje de escribir los nombres tal cual están registrados. Se arma con la configuración del importador; para
  otro catálogo basta con agregar `plantilla: { titulo }`.
- Importar ya no crea valores de catálogo (02-12): si un tipo, categoría, unidad, almacén, insumo o proveedor del archivo no
  está registrado, la fila queda con error («no está registrado en …; escríbelo tal cual está registrado») y no se
  guarda. Antes se creaba con el nombre escrito, lo que generaba duplicados por mala escritura. Si el back crea
  catálogos por su cuenta en `…/importacion` (lote), conviene que aplique la misma regla.
