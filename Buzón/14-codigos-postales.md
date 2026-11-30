# 14. Códigos postales: autollenado de la dirección

**Pantallas:** Empleados (pestaña Domicilio), Clientes y Proveedores (pestaña Domicilio fiscal), en Crear y Editar.
**Estado en el front:** terminado (29-11). **Necesita al backend**: mientras no exista el endpoint, el campo muestra «No se pudieron sugerir los datos del código postal; captúralos a mano» y todo se captura como antes.

## Qué hace la pantalla
Al capturar un código postal de 5 dígitos, el front pide sus datos y sugiere:
- **Entidad federativa**, **Municipio** y **Localidad** (ciudad).
- **Colonia**: la llena si el CP tiene una sola; si tiene varias, se ofrecen como sugerencias al escribir.

Solo llena campos vacíos o que él mismo llenó; no pisa lo capturado ni lo guardado al editar.

## Por qué en el backend
El catálogo de Correos de México dice: *«se proporciona en forma gratuita para uso particular, no estando permitida su comercialización, total o parcial, ni su distribución a terceros»*. En el front quedaría descargable por cualquiera; en el backend solo se responde la consulta de un CP a usuarios con sesión.

## Endpoint
`GET codigos-postales/:cp` — con sesión (token normal).

**200**
```json
{
  "cp": "64000",
  "estado": "Nuevo León",
  "municipio": "Monterrey",
  "ciudad": "Monterrey",
  "asentamientos": [
    { "nombre": "Monterrey Centro", "tipo": "Colonia" },
    { "nombre": "La Finca", "tipo": "Colonia" }
  ]
}
```
- `ciudad`: `""` cuando el CP no pertenece a una ciudad (el front entonces no toca Localidad).
- `asentamientos`: sin repetidos, en el orden del catálogo.

**204 sin cuerpo** si el CP no existe (el front muestra «No encontramos este código postal; captura los datos a mano»).
> No usar 404 para «no existe»: hoy un 404 es también lo que responde una ruta no publicada, y el front lo toma como «servicio no disponible».
**400** si `:cp` no son 5 dígitos (el front no llama en ese caso).
Cualquier otro error: el front lo ignora en silencio (no abre el diálogo de error).

## Fuente y carga de datos
1. Descargar el TXT de https://www.correosdemexico.gob.mx/SSLServicios/ConsultaCP/CodigoPostal_Exportar.aspx (estado «Todos», formato TXT). Hoy: ZIP de 2.1 MB → `CPdescarga.txt` de 15.7 MB, versión 21-11-2026.
2. El archivo es **latin-1**, separado por `|`. Renglón 1: aviso legal; renglón 2: encabezados; desde el 3: datos.
3. Columnas que se usan: `d_codigo` (CP), `d_asenta` (colonia), `d_tipo_asenta` (tipo), `D_mnpio` (municipio), `d_estado` (estado), `d_ciudad` (ciudad).
4. Resultado esperado: **31,860 CP** (~145 mil asentamientos).

Tabla sugerida:

| Columna | Tipo | Nota |
|---------|------|------|
| `codigo_postal` | char(5) | índice |
| `asentamiento` | varchar | `d_asenta` |
| `tipo_asentamiento` | varchar | `d_tipo_asenta` |
| `municipio` | varchar | `D_mnpio` |
| `estado` | varchar | `d_estado` |
| `ciudad` | varchar null | `d_ciudad` |

Cargarla con una migración o un comando de importación; actualizarla cuando Correos de México publique una versión nueva (unas veces al año).
En [anexos/convertir-codigos-postales.py](anexos/convertir-codigos-postales.py) está cómo el front leyó y agrupó el archivo (referencia).

## Para probar
- `GET codigos-postales/01000` → 1 asentamiento «San Ángel», Álvaro Obregón, Ciudad de México.
- `GET codigos-postales/64000` → 2 asentamientos, Monterrey, Nuevo León.
- `GET codigos-postales/99999` → 204 sin cuerpo.

## Código del front
`src/app/core/services/codigo-postal.service.ts` (llamada), `src/app/shared/utils/codigo-postal.util.ts` (reglas de llenado), `src/app/shared/components/cp-hint/` (texto bajo el campo).

## Estado en el backend (29-11)
Hecho en back `feat/mejoras-02` (V29), sin publicar:
- La tabla `codigos_postales` se crea **vacía**: el catálogo no va en el repositorio.
- `GET codigos-postales/:cp` responde `200`, `204` o `400`.
- `POST codigos-postales/importar` es solo para el administrador. Recibe un multipart con `archivo` y acepta el **ZIP** tal como lo baja la página de Correos de México (2.1 MB) o el TXT.
  - Con el TXT de 15.7 MB hay que subir `spring.servlet.multipart.max-file-size` y `max-request-size`, que hoy están en 10 MB.
  - La carga reemplaza todo el catálogo.
- **Pendiente:** después de publicar, el administrador debe subir el ZIP una vez.
