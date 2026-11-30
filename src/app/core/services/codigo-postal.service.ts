import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SKIP_ERROR_DIALOG, SKIP_LOADING } from '@core/auth.interceptor';
import { firstValueFrom } from 'rxjs';

/** Datos de un código postal según el Catálogo Nacional de Códigos Postales (SEPOMEX). */
export interface InfoCodigoPostal {
  cp: string;
  estado: string;
  municipio: string;
  /** Ciudad o localidad; vacío cuando el CP no pertenece a una ciudad. */
  ciudad: string;
  /** Colonias / asentamientos del CP. */
  asentamientos: { nombre: string; tipo: string }[];
}

/** Resultado de la búsqueda: `null` = el CP no existe; `'error'` = no se pudo consultar. */
export type ResultadoCodigoPostal = InfoCodigoPostal | null | 'error';

/**
 * Consulta un código postal en el backend (`GET codigos-postales/:cp`, Buzón 14).
 * El catálogo de SEPOMEX vive en el backend: su licencia no permite distribuirlo a terceros.
 * Sin pantalla de carga ni diálogo de error: es una sugerencia, no debe estorbar la captura.
 */
@Injectable({ providedIn: 'root' })
export class CodigoPostalService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, InfoCodigoPostal | null>();

  async buscar(cp: string | null | undefined): Promise<ResultadoCodigoPostal> {
    const limpio = (cp ?? '').trim();
    if (!/^\d{5}$/.test(limpio)) return null;
    if (this.cache.has(limpio)) return this.cache.get(limpio)!;
    const context = new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_DIALOG, true);
    try {
      // 200 = encontrado · 204 (cuerpo vacío) = el CP no existe. Un 404 es que el endpoint aún no está publicado.
      const info = await firstValueFrom(this.http.get<InfoCodigoPostal | null>(`codigos-postales/${limpio}`, { context }));
      const valor = info && info.cp ? info : null;
      this.cache.set(limpio, valor);
      return valor;
    } catch {
      return 'error';
    }
  }
}
