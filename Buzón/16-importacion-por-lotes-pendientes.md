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

## Pendientes (actualizado 01-12)

| # | Pendiente | Estado |
|---|-----------|--------|
| 16.1 | Desplegar back y front juntos | **Hecho** (Julio, 01-12) |
| 16.2 | Prueba en producción con un Excel chico, con y sin «Actualizar existentes» | Pendiente (Julio) |
| 16.3 | Exportar en compras salía con columnas de almacenes | **Hecho**: exporta las columnas visibles de la tabla; «Almacén» no se ve en ninguna, así que no sale |
| 16.4 | El alta de sistemas de almacenamiento no guarda el departamento | **Hecho** (opción A): alta, edición, tabla e importador |
| 16.5 | Proveedores sin días de crédito | **Hecho**: alta, edición, consulta e importador |
| 16.6 | Importar compras o inventario por Excel | Pendiente: es una función nueva por diseñar |
| 16.7 | Subir el catálogo de códigos postales | Pendiente (admin): ver los pasos abajo |

### 16.3 Exportar en compras (hecho)

En cada pantalla, el Excel sale con las mismas columnas que muestra su tabla y en el mismo orden. No incluye las
columnas de selección ni de acciones. Ninguna de estas tablas muestra «Almacén», así que no se exporta.

| Pantalla | Columnas del Excel |
|---|---|
| Órdenes de compra | Solicitud, Proveedor, Folio externo, Total, Prioridad, Solicitado, Modificado, Estatus factura, Facturado |
| Solicitudes de compra | Solicitud, Proveedor, Partidas, Total, Prioridad, Solicitado, Modificado, Estatus |
| Recepciones de compra | Solicitud, Proveedor, Total partidas, Prioridad, Solicitado el, Recibido el, Estatus |

- **Prioridad y estatus:** salen con la misma etiqueta que el chip de la tabla. Por ejemplo, en solicitudes PENDIENTE
  sale «Por autorizar».
- **Fechas:** salen con el formato de la pantalla.
- **Total:** sale como número.

Se probó en local con 3 órdenes, comparando el Excel descargado contra la tabla.

### 16.4 Sistemas de almacenamiento sin departamento (hecho, opción A)

Julio eligió la opción A (usarlo). Queda así:
- **Back:** el alta ya guarda el departamento.
- **Front:** alta y edición tienen el selector «Departamento» (opcional) y el campo «Capacidad». La edición
  siempre manda los dos, así que ya no se borran al cambiar otro dato.
- **Tabla:** tiene las columnas Capacidad y Departamento, con filtro.

Probado en local: se dio de alta un sistema con «Producción» y 12000; luego se editó solo el alias y se
conservaron el departamento y la capacidad.

Contexto (antes del cambio):

Qué pasa hoy:
- **Back, alta (`POST sistemas-almacenamiento`):** el servicio busca el departamento si llega `idDepartamento`, pero
  `SistemasDeAlmacenamientoValueMapper.SistemasDeAlmacenamientoRequestToEntity(dto, departamento)` no lo asigna,
  así que se pierde.
- **Back, edición (`PUT`):** sí lo asigna. Pero si no llega `idDepartamento`, lo pone en null y **borra el que
  tenía**.
- **Front:** las pantallas de alta y edición de sistemas **no tienen campo de departamento** y la tabla no lo
  muestra. Hoy nadie lo captura ni lo ve.
- **Uso:** ningún otro proceso del back (medidores, bitácora, inventario) usa el departamento del sistema. Solo
  sale en la respuesta.
- **Importación:** el importador nuevo sí guarda el departamento. Si después alguien edita ese sistema en
  pantalla, el PUT lo borra, porque la pantalla no lo manda.

Hay que elegir una opción:

| Opción | Qué se hace | Cuándo conviene |
|---|---|---|
| **A. Usarlo** (recomendada si el sistema pertenece a un área) | Back: asignar el departamento en el alta (una línea en el mapper). Front: selector «Departamento» en alta y edición, columna en la tabla, y la edición lo manda siempre. | Si se quiere filtrar o reportar sistemas, tanques y medidores por área |
| **B. Quitarlo** | Quitar la columna «Departamento» del importador y dejar el campo sin uso | Si el departamento no aporta nada a la operación |
| **C. Mínima** | Back: asignar el departamento en el alta y no borrarlo en la edición cuando no llega | Solo para no perder datos mientras se decide A o B |

Con A o C no hace falta migrar datos: los sistemas que ya existen siguen sin departamento hasta que alguien lo
asigne.

### 16.5 Días de crédito en proveedores (hecho)

- **Back:** el DTO recibe `diasDeCredito`, la respuesta lo devuelve, y el alta, la edición y la importación lo
  guardan.
  - Con pago a **crédito** es obligatorio, con mínimo 1; si falta, responde 409 con un mensaje claro.
  - Con otra condición de pago se guarda vacío.
- **Front:** campo «Días de crédito» en alta y edición. Solo aparece y es obligatorio cuando la condición de pago es
  «Crédito», igual que en clientes.
- **Importador:** tiene la columna «Días de crédito».
- **Pruebas:**
  - pruebas unitarias del back;
  - en local por API: alta, consulta, cambio a contado e importación;
  - en pantalla: un proveedor guardado a crédito con 21 días y la edición cargando esos 21 días.

### 16.7 Catálogo de códigos postales: pasos

El autollenado de la dirección (punto 14) solo funciona después de cargar el catálogo de Correos de México una vez.
Mientras no se cargue, la colonia y el municipio se capturan a mano y no aparece ningún error.

1. **Descargar el archivo:** entrar al sitio de Correos de México → «Consulta códigos postales» → «Descarga».
   Elegir **toda la República** en formato **TXT**. Baja un ZIP de unos 2 a 3 MB.
2. **Subirlo con el usuario `admin`:** solo el usuario `admin` puede hacerlo; cualquier otro recibe 403. Se acepta
   el ZIP tal cual o el TXT, siempre que no pase de 10 MB; el TXT descomprimido pesa más de 10 MB, así que conviene
   subir el ZIP. Desde PowerShell, con la ruta del ZIP descargado:

   ```powershell
   $cred = Get-Credential admin
   $api  = 'https://back.purificadoratancol.com/api/v1'
   $tok  = (Invoke-RestMethod -Method Post -Uri "$api/auth/login" -ContentType 'application/json' -Body (@{ nombreUsuario = 'admin'; contrasena = $cred.GetNetworkCredential().Password } | ConvertTo-Json)).token
   curl.exe -X POST -H "Authorization: Bearer $tok" -F "archivo=@$HOME\Downloads\CPdescargatxt.zip" "$api/codigos-postales/importar"
   ```

   Responde algo como `{"codigosPostales": 32000, "asentamientos": 145000}`.
3. **Comprobar:** en el alta de un cliente o proveedor, escribir un código postal (por ejemplo, 64000) y revisar que
   se llenen el estado, el municipio y la colonia.

Cada vez que se sube un archivo, **reemplaza todo el catálogo** en una sola transacción. Se puede repetir cuando
Correos publique una versión nueva.

Si se prefiere no usar PowerShell, se puede agregar en el front un botón «Cargar catálogo de CP», visible solo para
`admin`. Es un cambio chico, y se puede pedir aparte.

## Reglas que quedaron en la importación (referencia)

- **Existentes:** el nombre o la llave se compara sin mayúsculas y sin espacios a los lados, ignorando los registros borrados. Sin la casilla, los existentes se **omiten**. Con la casilla, se **mezclan**: solo cambian los campos que traen dato, una celda vacía no borra nada y la llave (el nombre) nunca cambia.
- **Inventario inicial:** la llave es almacén+producto. Un registro que ya existe siempre se omite, para no tocar existencias que ya cambiaron por movimientos.
- **Insumos:** un nombre que pertenece a un insumo borrado da error, porque la base no deja repetirlo.
- **Errores:** cada fila con error trae su motivo y se puede descargar en Excel. Una fila con error no detiene el resto del lote. Un lote de más de 1000 filas se rechaza con 409.
