// auth.interceptor.ts
import { HttpInterceptorFn, HttpContextToken, HttpEventType } from '@angular/common/http';
import { catchError, finalize, from, map, retry, tap, throwError } from 'rxjs';
import { ConexionService, esFalloDeConexion } from './conexion/conexion.service';
import { environment } from '../../environments/environment';
import { inject } from '@angular/core';
import { LoadingService } from '@shared/components/loading/loading-service.service';
import { DialogErrorService } from '@shared/components/error-modal/dialog-error.service';
import { Router } from '@angular/router';
import { LocalStorageService } from '@shared/services/local-storage.service';

export const SKIP_LOADING = new HttpContextToken<boolean>(() => false);
/** Consultas en segundo plano (p. ej. revisar notificaciones): si fallan no se muestra el aviso de error. */
export const SKIP_ERROR_DIALOG = new HttpContextToken<boolean>(() => false);

/**
 * Mientras sea mayor que 0 no se muestra el aviso de error: lo usan procesos por lotes (p. ej. eliminar varios
 * registros) que muestran el resultado de cada uno en su propia pantalla.
 */
export const erroresSilenciados = { activos: 0 };

const ABS_RE = /^https?:\/\//i;
const I18N_RE = /(^|\/)(assets\/)?i18n\/[^/]+\.json(\?.*)?$/i;
const AUTH_RE = /\/auth\/(login|signin|register|refresh|forgot|reset)(\/|$)/i;

function isAbsolute(url: string) { return ABS_RE.test(url); }
function isI18n(url: string) { return I18N_RE.test(url); }
function isAuth(url: string) { return AUTH_RE.test(url); }
function joinBase(base: string, path: string) {
  const b = base.replace(/\/+$/, '');
  const p = path.replace(/^\/+/, '');
  return `${b}/${p}`;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  const dialogError = inject(DialogErrorService);
  const router = inject(Router);
  const ls = inject(LocalStorageService);
  const conexion = inject(ConexionService);

  const skip = req.context.get(SKIP_LOADING);

  // 1) Resolver URL final: solo prefijar si es relativa y no es i18n
  let url = req.url;
  if (!isAbsolute(url) && !isI18n(url)) {
    url = joinBase(environment.apiUrl, url);
  }

  // 2) Headers: NO meter Authorization a endpoints de auth
  let headers = req.headers;
  const token = localStorage.getItem('token');
  if (token && !isAuth(url)) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }
  // Fuerza JSON solo si no viene ya (opcional)
  const isFormDataBody = typeof FormData !== 'undefined' && req.body instanceof FormData;
  const isBlobBody = typeof Blob !== 'undefined' && req.body instanceof Blob;

  if (!headers.has('Content-Type') && req.body != null && !isFormDataBody && !isBlobBody) {
    // Default to JSON unless the body needs the browser to set headers (e.g., FormData uploads)
    headers = headers.set('Content-Type', 'application/json');
  }

  const cloned = req.clone({ url, headers });

  if (!skip) loading.show(req.method, url);

  // Peticiones al back (no las traducciones ni otros dominios).
  const esApi = !isI18n(req.url) && url.startsWith(environment.apiUrl.replace(/\/+$/, ''));
  const esLectura = req.method === 'GET' || req.method === 'HEAD';
  let fallosSinCaida = 0;

  const mostrarError = (error: unknown) => {
    const status = Number((error as any)?.status ?? 0);
    // Un dato mal escrito en el login se muestra en el formulario.
    const authMistake = isAuth(url) && status >= 400 && status < 500;
    if (!isI18n(req.url) && !authMistake && !req.context.get(SKIP_ERROR_DIALOG) && erroresSilenciados.activos === 0 && !dialogError.display()) {
      dialogError.dataError.set(error);
      dialogError.request = req.clone();
      dialogError.display.set(true);
    }
  };

  return next(cloned).pipe(
    tap((ev) => { if (esApi && ev.type === HttpEventType.Response) conexion.respondio(); }),
    // Lecturas sin respuesta del servidor (se está reiniciando o no hay red): esperan a que vuelva y se
    // repiten solas. Si el servidor sí responde a la revisión, se reintenta 2 veces y luego se muestra el error.
    retry({
      delay: (error) => {
        if (!esApi || !esLectura || !conexion.appLista || !esFalloDeConexion(error)) return throwError(() => error);
        return from(conexion.esperar()).pipe(
          map((caida) => {
            if (!caida && ++fallosSinCaida > 2) throw error;
            return 0;
          })
        );
      },
    }),
    catchError((error) => {
      const status = Number(error?.status ?? 0);

      if (status === 401 && !isAuth(url)) {
        try { ls.setLogoutReason('SESSION_EXPIRED'); } catch {}
        try { ls.logout(); } catch {}
        router.navigateByUrl('/login');
        return throwError(() => error);
      }

      if (esApi && esFalloDeConexion(error)) {
        if (!conexion.appLista) {
          // Al arrancar: sin modal; el aviso flotante aparece al mostrarse la pantalla y sigue revisando.
          void conexion.esperar();
          return throwError(() => error);
        }
        if (!esLectura) {
          // Un guardado que no llegó: lo dice el aviso flotante. Si el servidor sí responde, es otro
          // problema y se muestra el error de siempre.
          conexion.guardadoPerdido.set(true);
          conexion.esperar().then((caida) => {
            if (!caida) {
              conexion.guardadoPerdido.set(false);
              mostrarError(error);
            }
          });
          return throwError(() => error);
        }
      }

      mostrarError(error);
      return throwError(() => error);
    }),
    finalize(() => { if (!skip) loading.hide(req.method, url); })
  );
};
