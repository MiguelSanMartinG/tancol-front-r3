# 7. Preferencias por usuario (opcional)

Hoy se guardan **en el navegador** (localStorage). Si se cambia de equipo se pierden. Si el backend las guarda, el front solo cambia el lugar de lectura/escritura.

| Preferencia | Clave actual en el navegador | Formato |
|-------------|------------------------------|---------|
| Orden y tarjetas minimizadas | `tancol:inventario-diario:tarjetas:<idEmpleado>:preferencias` | `{ orden: ["areaId|insumoId"], minimizadas: [...] }` |
| Modo oscuro | `tancol:tema` | `"claro"` \| `"oscuro"` |
| Novedades vistas | `tancol:novedades-vistas:<idEmpleado>` | versión vista, p. ej. `"1.2.0"` |
| Favoritos de Catálogos | `catalogFavorites` (no distingue usuario) | lista de rutas, p. ej. `["./cliente"]` |

Endpoint sugerido: `GET/PUT usuarios/me/preferencias` con un objeto libre `{ clave: valor }`.

> Las **tarjetas agregadas** en Inventario diario ya no son una preferencia: son del área y se guardan en el backend (`inventario-diario/cupos`).

## Estado en el front (2026-12-03, versión 1.8.4)

Conectado con `GET/PUT usuarios/me/preferencias` (objeto libre). Claves que envía el front:

| Clave | Valor |
|---|---|
| `tema` | `"claro"` \| `"oscuro"` |
| `novedadesVistas` | versión vista, p. ej. `"1.8.4"` |
| `favoritosCatalogos` | lista de rutas |
| `inventarioDiarioTarjetas` | `{ orden: [...], minimizadas: [...] }` |
| `cajaDestacados` | lista de ids de productos Tancol |

Al entrar se traen y se copian al navegador; al cambiar una, se envía el objeto completo (`PUT`). Si el `GET` falla o
tarda más de 5 s, todo sigue solo en el navegador. Falta confirmar en producción que el endpoint responde.
