import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SKIP_ERROR_DIALOG, SKIP_LOADING } from '@core/auth.interceptor';
import { firstValueFrom, timeout } from 'rxjs';

/** Preferencia que se guarda por usuario en el servidor (Buzón 7) y se refleja en el navegador. */
interface Preferencia {
  /** Clave en `usuarios/me/preferencias`. */
  clave: string;
  /** Clave en localStorage que ya usa la pantalla. */
  local: () => string;
  /** true: el valor local es JSON (lista u objeto); false: texto. */
  json: boolean;
}

function usuarioActual(): string {
  try {
    const info = JSON.parse(localStorage.getItem('userInfo') ?? 'null');
    return info?.idEmpleado || info?.nombreUsuario || 'anonimo';
  } catch {
    return 'anonimo';
  }
}

const PREFERENCIAS: Preferencia[] = [
  { clave: 'tema', local: () => 'tancol:tema', json: false },
  { clave: 'novedadesVistas', local: () => `tancol:novedades-vistas:${usuarioActual()}`, json: false },
  { clave: 'favoritosCatalogos', local: () => 'catalogFavorites', json: true },
  { clave: 'inventarioDiarioTarjetas', local: () => `tancol:inventario-diario:tarjetas:${usuarioActual()}:preferencias`, json: true },
  { clave: 'cajaDestacados', local: () => 'tancol-liquidacion-caja-destacados', json: true },
];

/**
 * Preferencias por usuario (tema, novedades vistas, favoritos, tarjetas del inventario diario y destacados de la caja).
 * Las pantallas siguen leyendo y escribiendo en el navegador; este servicio:
 * - al entrar, trae las del servidor y las copia al navegador (así se conservan al cambiar de equipo);
 * - cuando una cambia, envía todas al servidor (con una pausa, para juntar cambios seguidos).
 * Si el servidor no las tiene (o falla), todo sigue funcionando solo con el navegador.
 */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly http = inject(HttpClient);
  private readonly contexto = new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_DIALOG, true);
  /** false si el servidor no respondió: no se intenta guardar. */
  private disponible = false;
  private envio: ReturnType<typeof setTimeout> | undefined;

  /** Trae las preferencias del servidor y las deja en el navegador. Regresa true si cambió alguna. */
  async cargar(): Promise<boolean> {
    try {
      const remotas = await firstValueFrom(this.http.get<Record<string, unknown>>('usuarios/me/preferencias', { context: this.contexto }).pipe(timeout(5000)));
      this.disponible = true;
      if (!remotas || typeof remotas !== 'object') return false;
      let cambio = false;
      for (const p of PREFERENCIAS) {
        if (!(p.clave in remotas) || remotas[p.clave] == null) continue;
        const valor = p.json ? JSON.stringify(remotas[p.clave]) : String(remotas[p.clave]);
        if (localStorage.getItem(p.local()) !== valor) {
          localStorage.setItem(p.local(), valor);
          cambio = true;
        }
      }
      // Primera vez en el servidor: se suben las que ya había en este navegador.
      if (PREFERENCIAS.some((p) => !(p.clave in remotas) && localStorage.getItem(p.local()) != null)) this.alCambiar();
      return cambio;
    } catch {
      this.disponible = false;
      return false;
    }
  }

  /** Avisa que cambió una preferencia en el navegador; se envían todas al servidor. */
  alCambiar(): void {
    if (!this.disponible) return;
    clearTimeout(this.envio);
    this.envio = setTimeout(() => {
      const cuerpo: Record<string, unknown> = {};
      for (const p of PREFERENCIAS) {
        const valor = localStorage.getItem(p.local());
        if (valor == null) continue;
        try {
          cuerpo[p.clave] = p.json ? JSON.parse(valor) : valor;
        } catch {
          /* valor ilegible: no se envía */
        }
      }
      this.http.put('usuarios/me/preferencias', cuerpo, { context: this.contexto }).subscribe({ error: () => {} });
    }, 800);
  }
}
