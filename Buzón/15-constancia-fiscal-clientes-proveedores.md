# 15. Constancia de situación fiscal en clientes y proveedores

**Pantallas:** Clientes y Proveedores → Crear / Editar (y Detalle de cliente) → pestaña **Documentos**.
**Estado en el front:** terminado (30-11). **Necesita al backend**: sin los endpoints, guardar **con** archivo falla (sin archivo se guarda como antes).

## Qué hace la pantalla
Igual que los documentos del empleado (Buzón 12), con un solo documento **opcional**:
- Archivo de la constancia (PDF, JPG o PNG, máximo 10 MB) con vista previa, Reemplazar y Quitar.
- Fecha de emisión y casilla **«Tiene vigencia»**; si se marca, la fecha de vigencia es obligatoria.
- Vencida en rojo; por vencer (30 días o menos) en ámbar.

## Endpoints que usa el front
| Método | Ruta | Para qué |
|--------|------|----------|
| `POST` | `cliente/documentos/archivo` | Subir el archivo (`FormData`, campo `file`). Responde `{ "fileName": "..." }`. |
| `GET` | `cliente/documentos/archivo/{fileName}` | Descargar el archivo guardado (con sesión) para la vista previa. |
| `POST` | `proveedor/documentos/archivo` | Igual, para proveedores. |
| `GET` | `proveedor/documentos/archivo/{fileName}` | Igual, para proveedores. |

Mismo comportamiento que `empleados/documentos/archivo`.

## Campo nuevo en crear / editar / consultar
`POST cliente`, `PUT cliente/:id`, `POST proveedor`, `PUT proveedor/:id` mandan, y `GET` de cada uno debe regresar:

```json
"constanciaFiscal": {
  "archivo": "csf-8f2c1.pdf",
  "fechaEmision": "2026-11-15",
  "fechaVigencia": "2027-11-15"
}
```
- `constanciaFiscal: null` = sin constancia (también cuando el usuario la quita al editar).
- `fechaEmision` y `fechaVigencia` en `yyyy-MM-dd`; `fechaVigencia: null` si no tiene vigencia.
- Si el backend ignora campos desconocidos (Jackson por defecto), hoy el front no truena: simplemente no se guarda.

## Opcional: aviso de vencimiento
Si se quiere avisar como en empleados, reutilizar la tarea diaria del Buzón 12 con un tipo `CONSTANCIA_FISCAL_VIGENCIA` (30 días antes y el día que vence), mandando `clienteId` o `proveedorId`.

## Código del front
`src/app/shared/components/constancia-fiscal/` (componente y `constancia-fiscal.ts`: grupo, `prepararConstancia`, `constanciaDesdeResponse`) y los componentes registrar/editar de `cliente` y `proveedor`.
