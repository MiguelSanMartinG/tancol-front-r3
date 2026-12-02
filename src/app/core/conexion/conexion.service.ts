import { Injectable, NgZone, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

export type EstadoConexion = 'ok' | 'perdida' | 'restaurada';

/** Pausas entre revisiones mientras el servidor no responde (ms): rápido al inicio y luego cada 10 s. */
const PAUSAS = [1500, 2500, 4000, 6000, 8000, 10000];
/** Tiempo máximo para que responda la revisión de salud. */
const TIEMPO_REVISION = 5000;
/** Cuánto se muestra «Conexión restaurada». */
const TIEMPO_RESTAURADA = 3500;

/**
 * Estado de la conexión con el servidor.
 *
 * Cuando una petición falla sin respuesta (estado 0) o el proxy responde 502/503/504 (el back se está
 * reiniciando), se revisa `GET health`. Si tampoco responde, la conexión se da por perdida, se muestra el
 * aviso flotante y se sigue revisando hasta que vuelva. Las lecturas que fallaron esperan aquí y se
 * repiten solas al restaurarse.
 */
@Injectable({ providedIn: 'root' })
export class ConexionService {
  private readonly zone = inject(NgZone);

  readonly estado = signal<EstadoConexion>('ok');
  /** Revisiones fallidas desde que se perdió la conexión. */
  readonly intentos = signal(0);
  /** Segundos que faltan para la siguiente revisión. */
  readonly siguienteEn = signal(0);
  /** Hubo un guardado (POST/PUT/PATCH/DELETE) que no llegó durante la caída. */
  readonly guardadoPerdido = signal(false);

  /**
   * Mientras la app arranca (APP_INITIALIZER) no se reintenta: la pantalla aún no existe y se quedaría
   * en blanco. Lo marca el componente raíz al iniciar.
   */
  appLista = false;

  private espera: Promise<boolean> | null = null;
  private despertar: (() => void) | null = null;
  private timerRestaurada: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('offline', () => this.zone.run(() => void this.esperar()));
      window.addEventListener('online', () => this.zone.run(() => this.reintentarAhora()));
    }
  }

  /**
   * Revisa el servidor y resuelve cuando responde. Devuelve `true` si hubo caída (no respondió en la
   * primera revisión). Las llamadas simultáneas comparten la misma espera.
   */
  esperar(): Promise<boolean> {
    if (!this.espera) {
      this.espera = this.vigilar().finally(() => (this.espera = null));
    }
    return this.espera;
  }

  /** Revisa ya, sin esperar la pausa en curso (botón «Reintentar ahora» o vuelve la red). */
  reintentarAhora(): void {
    if (this.despertar) this.despertar();
    else if (this.estado() === 'perdida') void this.esperar();
  }

  /** Una petición al servidor respondió: si se veía caída, ya volvió. */
  respondio(): void {
    if (this.estado() === 'perdida') this.reintentarAhora();
  }

  descartarAviso(): void {
    clearTimeout(this.timerRestaurada);
    if (this.estado() === 'restaurada') this.estado.set('ok');
    this.guardadoPerdido.set(false);
  }

  private async vigilar(): Promise<boolean> {
    let caida = this.estado() === 'perdida';
    let intento = 0;
    for (;;) {
      if (await this.saludable()) {
        if (caida) this.restaurada();
        return caida;
      }
      if (!caida) {
        caida = true;
        clearTimeout(this.timerRestaurada);
        this.estado.set('perdida');
      }
      intento++;
      this.intentos.set(intento);
      await this.pausa(PAUSAS[Math.min(intento - 1, PAUSAS.length - 1)]);
    }
  }

  private restaurada(): void {
    this.intentos.set(0);
    this.siguienteEn.set(0);
    this.estado.set('restaurada');
    clearTimeout(this.timerRestaurada);
    this.timerRestaurada = setTimeout(() => {
      if (this.estado() === 'restaurada') {
        this.estado.set('ok');
        this.guardadoPerdido.set(false);
      }
    }, this.guardadoPerdido() ? TIEMPO_RESTAURADA * 2 : TIEMPO_RESTAURADA);
  }

  private async saludable(): Promise<boolean> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIEMPO_REVISION);
    try {
      const url = `${environment.apiUrl.replace(/\/+$/, '')}/health`;
      const r = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      return r.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(t);
    }
  }

  /** Pausa con cuenta regresiva; `reintentarAhora()` la corta. */
  private pausa(ms: number): Promise<void> {
    return new Promise((resolve) => {
      let restante = Math.ceil(ms / 1000);
      this.siguienteEn.set(restante);
      const tic = setInterval(() => this.siguienteEn.set(Math.max(0, --restante)), 1000);
      const fin = setTimeout(listo, ms);
      const self = this;
      function listo() {
        clearInterval(tic);
        clearTimeout(fin);
        self.despertar = null;
        self.siguienteEn.set(0);
        resolve();
      }
      this.despertar = listo;
    });
  }
}

/** Fallo de red o del proxy mientras el back no está: no hay respuesta de la aplicación. */
export function esFalloDeConexion(error: unknown): boolean {
  const status = Number((error as { status?: unknown })?.status ?? -1);
  return status === 0 || status === 502 || status === 503 || status === 504;
}
