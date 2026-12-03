/**
 * Registro de cambios que ve el usuario al entrar después de una actualización.
 *
 * En cada actualización agrega una entrada AL INICIO de la lista: la primera es la versión vigente.
 * Escribe cambios puntuales y resumidos, en el lenguaje del usuario (qué cambió para él, no cómo).
 */
export interface Novedad {
  /** Número de versión visible, p. ej. «1.1.0». */
  version: string;
  /** Fecha de publicación, AAAA-MM-DD. */
  fecha: string;
  cambios: string[];
}

export const CHANGELOG: Novedad[] = [
  {
    version: '1.8.4',
    fecha: '2026-12-03',
    cambios: [
      'Medidores: la bitácora de un medidor de reemplazo también muestra, en gris, las lecturas del medidor al que reemplazó (y de toda la cadena), con la fecha, la lectura de cierre y el motivo de cada reemplazo.',
      'Medidores: en la gráfica de flujo, al elegir un medidor de reemplazo se suma el volumen de los medidores que reemplazó.',
      'Tus preferencias (modo oscuro, favoritos de Catálogos, novedades vistas, orden de las tarjetas del inventario diario y productos destacados de la caja) se guardan en tu usuario y te siguen a cualquier equipo.',
      'Clientes: botón «Por completar» para ver solo los registrados desde la liquidación que faltan por completar, y campo «Límite de crédito» para clientes a crédito.',
      'Productos Tancol: campo «Código de barras»; el lector de la caja de liquidación agrega el producto con él.',
      'Caja (propuesta): aviso de crédito al vender a crédito (disponible, saldo y vencido), «Cuadre de la ruta» contra lo que salió en el vehículo, y el conteo de efectivo se guarda con la liquidación.',
      'Roles: reporte «Permisos incompletos» con los roles que pueden ver un módulo pero no registrar, editar o eliminar.',
    ],
  },
  {
    version: '1.8.3',
    fecha: '2026-12-03',
    cambios: [
      'Liquidación y caja: al elegir cliente y producto con precio especial aparece un aviso por 10 segundos con el precio base y el precio asignado.',
      'Caja (propuesta): los productos quedan en un listado fijo a la izquierda, con búsqueda (Enter elige el primero) y destacados al inicio.',
      'Caja (propuesta) como punto de venta: primero se elige la ruta en tarjetas grandes; sin ruta no se puede capturar.',
      'Caja: el cliente va primero (los de la ruta arriba y botón «Público general») y tocar un producto lo agrega al carrito; si se toca otra vez, suma una pieza. La cantidad se ajusta con − y + en cada línea.',
      'Caja: atajos F2 (buscar producto), F3 (cliente), 1–9 (destacados), + / − (última línea), F9 (liquidar) y Esc; también funciona con lector de códigos.',
      'Caja en pantalla completa: sin títulos, con una barra de ruta, personal, fecha y hora.',
      'Caja: las observaciones de la liquidación quedan arriba de «Liquidar», y hay un «Contar efectivo» que calcula si falta o sobra.',
    ],
  },
  {
    version: '1.8.2',
    fecha: '2026-12-03',
    cambios: [
      'Liquidación y caja: al pagar con tarjeta de débito o crédito se marca «Factura» también en la siguiente partida que repite la forma de pago. «Crédito» (venta a cuenta) ya no la marca.',
      'Empleados: se respetan los permisos del rol. Sin permiso de registrar, editar o eliminar no aparecen esos botones, y abrir el formulario por la dirección regresa a la tabla con un aviso.',
      'Clientes: los registrados desde la liquidación muestran la etiqueta «Por completar». Se quita al guardarlos desde Clientes.',
      'Caja (propuesta): todo cabe en una pantalla sin scroll. Los datos de la liquidación quedan en una barra con la ruta y su resumen («Más datos» despliega fecha, bloque y personal); el totalizador y el reparto se despliegan abajo. Los productos y el carrito se recorren por dentro.',
    ],
  },
  {
    version: '1.8.1',
    fecha: '2026-12-02',
    cambios: [
      'Si se pierde la conexión con el servidor (por ejemplo, mientras se reinicia), abajo al centro aparece «Sin conexión con el servidor · Reintentando…» en lugar del error con código 0. Las pantallas que estaban cargando esperan y se llenan solas cuando vuelve, y aparece «Conexión restaurada».',
      'Si en ese momento intentaste guardar, el aviso te dice que el cambio no se guardó para que lo vuelvas a intentar al restaurarse.',
    ],
  },
  {
    version: '1.8.0',
    fecha: '2026-12-02',
    cambios: [
      'Catálogos: casilla en la primera columna para marcar varios registros (o todos, desde el encabezado) y eliminarlos juntos con el botón «Eliminar».',
      'Al marcar se abre un panel a la derecha con la lista de los marcados, donde puedes quitar los que no quieras; el botón final tiene 4 segundos para cancelar. Los que no se puedan eliminar se quedan en la lista con el motivo.',
      'Empleados: la selección múltiple desactiva a los empleados, igual que el botón individual.',
      'Tipos de impuesto: el botón Eliminar ya funciona.',
      'Confirmación antes de eliminar o quitar en: partidas de la bitácora de ventas, tablas de amonestaciones, permisos avanzados, partidas de liquidación, salida de material y transferencias, y filas de venta y mermas de la partida de bitácora.',
      'Bitácora de ventas: si una partida no se pudo eliminar en el servidor, ya no desaparece de la lista.',
      'Importar (Clientes, Proveedores, Insumos, Almacenes, Inventario inicial, Sistemas de almacenamiento, Tipos de cliente y Tipos de proveedor): botón «Descargar plantilla» con los campos obligatorios marcados, listas desplegables con los valores registrados (rutas, tipos, unidades, almacenes…) y notas de cómo llenar cada columna. Al subirla, las columnas se relacionan solas, y si es la plantilla de otro catálogo te avisa.',
      'Importar: si un dato de otro catálogo (tipo de cliente, tipo de proveedor, categoría, unidad de medida, almacén, insumo o proveedor) no está registrado, esa fila no se importa y se indica que lo escribas tal cual está registrado. Ya no se crean registros nuevos desde el archivo, así una mala escritura no genera duplicados.',
    ],
  },
  {
    version: '1.7.1',
    fecha: '2026-12-02',
    cambios: [
      'Empleados: al editar se conserva la fecha de nacimiento guardada (antes se ponía la de hoy) y «Ver detalle» la muestra.',
      '«Ver detalle» muestra más datos: empleados de cada departamento y tipo de empleado, productos de cada categoría Tancol, medidor padre, permisos y fechas de los roles, fechas y estado de los módulos, y departamentos con acceso a cada insumo.',
      'Liquidaciones: el totalizador muestra los ayudantes de todas las liquidaciones del rango al instante (antes solo de las primeras 150 y tardaba en cargar).',
    ],
  },
  {
    version: '1.7.0',
    fecha: '2026-12-01',
    cambios: [
      'Liquidación: «Liquidar» muestra un resumen completo (personal con foto, venta por forma de pago, producto y concepto, y todas las partidas) y el botón se llena en 4 segundos para poder cancelar; al terminar aparece un mensaje animado de éxito.',
      'Liquidación: avisos en vivo (folio repetido o no consecutivo, partidas incompletas, liquidación duplicada de la ruta y fecha) y barra de totales siempre visible.',
      'Liquidación: aviso antes de salir con datos sin guardar (botón Atrás, gesto de regresar o menú).',
      'Liquidación: cancelar una liquidación o una partida también usa el botón de 4 segundos.',
      'Liquidación: foto del chofer y de los ayudantes (se agranda con un clic), precios con signo de peso y resumen de venta del chofer visible al elegir la ruta.',
      'Liquidaciones: filtros de fecha con selector de rango y filtros contraídos (fechas, ruta y chofer; «Más filtros» para el resto). La tabla muestra la semana actual, de lunes a domingo.',
      'Liquidaciones: totalizador de venta por ruta y por chofer (con sus ayudantes) debajo de la tabla, con PDF del rango consultado; solo suma finalizadas y puede incluir las canceladas con su motivo.',
      'Nueva pantalla en prueba «Caja (propuesta)» para registrar liquidaciones como en un punto de venta: captura a la izquierda y carrito a la derecha, productos destacados, pantalla completa y apertura de pendientes y de la bitácora de ventas.',
    ],
  },
  {
    version: '1.6.0',
    fecha: '2026-12-01',
    cambios: [
      '«Ver detalle» muestra una tarjeta con todos los datos del registro ordenados por secciones; las selecciones múltiples (ayudantes, tipos de proveedor, sistemas, permisos…) se ven completas.',
      'Acciones de las tablas en el mismo orden en todos los catálogos: Editar, Ver detalle y Eliminar.',
      'Cuando un catálogo tiene más acciones, quedan en el botón de tres puntos (⋮), con Eliminar al final.',
      'Todas las tablas tienen el encabezado de los catálogos, con una línea divisoria entre columnas.',
    ],
  },
  {
    version: '1.5.1',
    fecha: '2026-11-30',
    cambios: [
      'Medidores: en un medidor reemplazado, el botón «Ir a la bitácora de…» ya lleva a la bitácora del medidor nuevo (y «Reemplaza a…» a la del anterior).',
    ],
  },
  {
    version: '1.5.0',
    fecha: '2026-11-30',
    cambios: [
      'Todos los formularios de catálogos tienen el mismo diseño: de 1 a 4 campos en una ventana sobre la lista; con más campos, a pantalla completa.',
      'Botón «Ver detalle» (ojo) en todos los catálogos: abre el registro en modo consulta, sin poder modificarlo.',
      'Empleados, equipos, insumos y productos Tancol muestran la foto en miniatura en la tabla; al hacer clic se ve en grande.',
      'Clientes y proveedores: pestaña «Documentos» para la constancia de situación fiscal (opcional), con fecha de emisión y vigencia; los datos fiscales y el domicilio fiscal van juntos.',
      'Teléfonos con formato (555) 123 4567 mientras se escriben.',
      'Notificaciones: la campana abre un panel del lado derecho.',
      'Medidores: gráfica de flujo de volumen por día, semana, mes o año, con PDF; reporte de anomalías con la tabla de los catálogos; los medidores reemplazados se marcan con un ícono.',
      'Árbol de medidores: zoom hasta 250 % (también con Ctrl + rueda), el camino al origen se resalta al pasar el cursor y los niveles tienen nombre.',
      'Todos los reportes se pueden exportar a PDF, y todos los PDF tienen el formato Tancol: encabezado con logo, quién y cuándo lo descargó, y «Página X de Y».',
      'Se quitó el botón de ayuda de la barra superior.',
    ],
  },
  {
    version: '1.4.0',
    fecha: '2026-11-29',
    cambios: [
      'Empleados, clientes y proveedores: el formulario se divide en pestañas; la que tiene datos obligatorios pendientes se marca con un aviso.',
      'Empleados: la foto de perfil es más chica y va junto a los datos generales.',
      'Empleados: los documentos se eligen en una lista (gris sin archivo, verde con palomita cargado) y a la derecha se ve el PDF o la imagen, con «Reemplazar» y «Quitar».',
      'Documentos del empleado: casilla «Tiene vigencia» en todos; los vencidos se marcan en rojo y los que vencen en 30 días o menos en ámbar.',
      'Empleados: rol y contraseña son opcionales; sin ellos el empleado queda registrado pero no puede iniciar sesión.',
      'Dirección: al capturar el código postal se sugieren estado, municipio, localidad y colonia (cuando el servicio esté disponible).',
      'Catálogos de 1 a 4 campos (tipos, categorías, unidades, departamentos, almacenes, roles, módulos y más) se capturan en una ventana sobre la lista.',
      'Insumos y productos Tancol se capturan a pantalla completa.',
      'Las columnas de fecha de los catálogos se llaman igual en todos: «Creado» y «Actualizado».',
    ],
  },
  {
    version: '1.3.0',
    fecha: '2026-11-27',
    cambios: [
      'Inventario diario: la tarjeta muestra solo lo firmado; la cantidad de lo registrado sin firmar no se muestra hasta que se firma.',
      'Inventario diario: las tarjetas muestran la foto del insumo (clic para verla en grande) y los íconos ya no se salen en pantallas angostas.',
      'Agregar insumo: cada almacén indica cuántos insumos tiene; los vacíos salen en gris y solo ves los almacenes que tienes asignados.',
      'Filtros de Inventario diario: el área se elige junto a las pestañas y se agregaron Ruta, Insumo, Roto por y Firmado.',
      'Partidas: se editan solo el mismo día; las de días anteriores se consultan con el filtro de fechas. Columnas ajustables y resúmenes nuevos por concepto y por roto por.',
      'Solicitudes de stock: tabla de 20 registros por página, fechas de respuesta y recepción en su propia columna, quién solicitó y las firmas de entrega y de recibido.',
      'Filtros contraíbles: a la vista quedan fechas, ruta y empleado; «Más filtros» muestra insumo, roto por y firmado.',
      'Solicitudes de stock: la cantidad y la nota se pueden ajustar durante 2 minutos después de enviarla.',
      'Solo quien agregó una tarjeta de insumo la puede eliminar.',
      'Avisos al momento: cuando el almacén acepta o rechaza tu solicitud aparece un aviso sin recargar la página.',
      'Las tablas de Partidas, Solicitudes y Confirmación de stock tienen el mismo aspecto que las de los catálogos.',
      'Recibir y firmar: botón «Declinar» para no aceptar lo entregado; el insumo se queda en el almacén y puedes volver a solicitar.',
      'Confirmación de stock: la nota del área va en su propia columna y al aceptar ves cuánto quedará en el almacén.',
      'Confirmación de stock: al aceptar, el responsable del almacén firma la entrega (o después con «Firmar entrega»); la firma se ve en Solicitudes de stock.',
      'Tarjetas: botón «+» para agregar una partida de ese insumo, y «Partidas por firmar» muestra esas partidas para firmarlas.',
      'Partidas: columnas «Registró» y «Firmó» con su fecha, y botón «Exportar» a Excel con las partidas y los resúmenes.',
      'Resumen de entregas contraíble, con fila de totales por concepto.',
      'Solicitudes de stock: «Mis solicitudes», contador de declinadas y canceladas, y clic en la fila para ver el detalle.',
      'Se quitó la confirmación del cupo del día: se puede trabajar desde el primer momento. Cada día la tarjeta inicia con lo que le quedó el día anterior (mayor o menor que la base); la base aplica el primer día.',
      'Cuadre de inventario: al crear eliges el tipo (diario, semanal, mensual, trimestral, semestral o anual) y, si quieres, una o varias categorías para contar solo esos insumos.',
      'Nuevo cuadre: cada almacén muestra cuántos insumos tiene y las categorías solo muestran las de ese almacén con su total; antes de crear ves cuántos insumos se van a contar.',
    ],
  },
  {
    version: '1.2.0',
    fecha: '2026-11-23',
    cambios: [
      'Menú lateral en íconos: al pasar el cursor se despliegan los módulos; el Dashboard pasó al primer lugar y abajo quedan Novedades y Cerrar sesión.',
      'Barra superior más delgada y translúcida, con el botón para cambiar entre modo claro y modo oscuro (se recuerda en tu navegador).',
      'Catálogos: «Buscar módulo» en la misma fila que la vista en cuadrícula o lista y el botón de editar; favoritos arriba sin repetirse y el conteo de cada grupo en una pastilla de color.',
      'Todas las pantallas con los mismos márgenes y el título a la misma altura.',
      'Carga más ligera: en lugar de la pantalla «Cargando…», cada pantalla muestra su forma (esqueleto) mientras llega la información.',
      'Las listas que vienen de catálogos (empleados, productos, rutas, clientes, áreas, almacenes…) tienen buscador.',
      'Filtros de fecha en reportes y bitácora: solo permiten hoy y días anteriores, y la fecha fin puede ser anterior a la de inicio (el rango se ordena solo).',
      'Nuevo (vista previa): Inventario diario de insumos, con cupo diario por área, partidas con firma y solicitudes de stock desde la tarjeta, y la pantalla de Confirmación de solicitudes para el almacén.',
    ],
  },
  {
    version: '1.1.0',
    fecha: '2026-11-21',
    cambios: [
      'Tablas: contenido alineado a la izquierda, encabezados en color, campo «Buscar en tabla» y fila resaltada al pasar el cursor.',
      'Formularios: los campos obligatorios se marcan con * y «Guardar» se habilita al completarlos; al editar el botón dice «Actualizar».',
      '«Cancelar» confirma antes de salir para que no pierdas datos por accidente.',
      'Nuevo diseño para adjuntar archivos e imágenes: arrastra y suelta, con vista previa y tamaño.',
      'Confirmación de eliminar con el mismo diseño en todos los catálogos.',
      'Las pantallas de «Ver detalle» solo muestran la flecha para regresar.',
      'Barra superior: «Búsqueda global» que se abre al centro con Ctrl K y ayudas en KPIs, Ayuda y Notificaciones.',
      'Equipos: la imagen va al inicio del formulario y «Tipo de equipo» tiene buscador.',
      'Bitácora de ventas: muestra por defecto la semana de viernes a jueves, con un nuevo selector de fechas que marca el rango, y el resumen de ventas en su propia tarjeta.',
      'Correcciones de ortografía en mensajes, reportes, dashboard y órdenes de compra.',
    ],
  },
];

export const VERSION_ACTUAL = CHANGELOG[0].version;
