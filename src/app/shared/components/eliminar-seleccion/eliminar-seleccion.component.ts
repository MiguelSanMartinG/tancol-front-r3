import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { erroresSilenciados } from '@core/auth.interceptor';
import { BotonCuentaComponent } from '@shared/components/boton-cuenta/boton-cuenta.component';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { catchError, concatMap, finalize, from, map, of, Subscription } from 'rxjs';
import { SeleccionTabla } from './seleccion-tabla';

/**
 * Botón «Eliminar (n)» de la barra de la tabla y panel lateral (como el de notificaciones) con la lista de los
 * registros seleccionados. El panel aparece al marcar el primero y no bloquea la tabla, para seguir marcando. En el panel se pueden quitar de la lista antes de eliminarlos; el botón final tiene
 * 4 segundos para cancelar. Los que no se puedan eliminar se quedan en la lista con el motivo.
 */
@Component({
  selector: 'app-eliminar-seleccion',
  imports: [ButtonModule, DrawerModule, BotonCuentaComponent],
  templateUrl: './eliminar-seleccion.component.html',
  styleUrl: './eliminar-seleccion.component.scss',
})
export class EliminarSeleccionComponent<T = any> {
  readonly seleccion = input.required<SeleccionTabla<T>>();
  /** En plural y minúsculas, p. ej. «rutas», «clientes». */
  readonly nombre = input('registros');
  /** «desactivar» para catálogos que no borran (p. ej. empleados). */
  readonly accion = input<'eliminar' | 'desactivar'>('eliminar');
  /** Se emite al terminar si se eliminó al menos uno (para recargar la tabla). */
  readonly eliminados = output<number>();

  private readonly messageService = inject(MessageService);
  private readonly boton = viewChild(BotonCuentaComponent);

  protected readonly textos = computed(() => TEXTOS[this.accion()]);
  protected readonly abierto = signal(false);
  protected readonly eliminando = signal(false);
  protected readonly avance = signal(0);
  protected readonly totalProceso = signal(0);
  protected readonly lista = computed(() => {
    const errores = this.seleccion().errores();
    const config = this.seleccion().config;
    return [...this.seleccion().marcados()].map(([clave, fila]) => ({
      clave,
      etiqueta: config.etiqueta(fila) || 'Sin nombre',
      detalle: config.detalle?.(fila) || '',
      error: errores.get(clave) ?? '',
    }));
  });
  protected readonly cantidad = computed(() => this.seleccion().cantidad());

  private proceso: Subscription | null = null;

  /** Cantidad anterior, para abrir el panel cada vez que se marca uno más. */
  private cantidadAnterior = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.proceso?.unsubscribe());
    // El panel se muestra en cuanto se marca un registro y se cierra al quedar la lista vacía.
    effect(() => {
      const cantidad = this.cantidad();
      untracked(() => {
        if (cantidad > this.cantidadAnterior) this.abierto.set(true);
        else if (cantidad === 0) this.cerrar();
        this.cantidadAnterior = cantidad;
      });
    });
  }

  protected abrir(): void {
    if (this.cantidad()) this.abierto.set(true);
  }

  protected cerrar(): void {
    if (this.eliminando()) return;
    this.boton()?.reiniciar();
    this.abierto.set(false);
  }

  protected quitar(clave: string): void {
    if (this.eliminando()) return;
    this.seleccion().quitar(clave);
    if (!this.cantidad()) this.cerrar();
  }

  protected vaciar(): void {
    if (this.eliminando()) return;
    this.seleccion().vaciar();
    this.cerrar();
  }

  /** Elimina uno por uno; los que fallan se quedan en la lista con el motivo. */
  protected eliminar(): void {
    const seleccion = this.seleccion();
    const filas = [...seleccion.marcados()];
    const orden = seleccion.config.ordenEliminar;
    if (orden) filas.sort(([, a], [, b]) => orden(a, b));
    if (!filas.length || this.eliminando()) {
      this.boton()?.reiniciar();
      return;
    }
    this.eliminando.set(true);
    this.avance.set(0);
    this.totalProceso.set(filas.length);
    let correctos = 0;
    let fallidos = 0;
    erroresSilenciados.activos += 1;
    this.proceso = from(filas)
      .pipe(
        // Lo que se desmarcó mientras se procesaba la lista ya no se elimina.
        concatMap(([clave, fila]) =>
          !seleccion.marcados().has(clave)
            ? of({ clave, error: '', omitido: true })
            : seleccion.config.eliminar(fila).pipe(
                map(() => ({ clave, error: '', omitido: false })),
                catchError((e) => of({ clave, error: mensajeError(e), omitido: false })),
              ),
        ),
        finalize(() => {
          erroresSilenciados.activos = Math.max(0, erroresSilenciados.activos - 1);
          this.eliminando.set(false);
          this.boton()?.reiniciar();
        }),
      )
      .subscribe({
        next: ({ clave, error, omitido }) => {
          this.avance.update((n) => n + 1);
          if (omitido) return;
          if (error) {
            fallidos += 1;
            seleccion.marcarError(clave, error);
          } else {
            correctos += 1;
            seleccion.quitar(clave);
          }
        },
        complete: () => this.terminar(correctos, fallidos),
      });
  }

  private terminar(correctos: number, fallidos: number): void {
    if (correctos) {
      this.eliminados.emit(correctos);
      this.messageService.add({
        key: 'top-right',
        severity: 'success',
        summary: this.textos().exito,
        detail: correctos === 1 ? `${this.textos().unoPasado} 1 registro.` : `${this.textos().variosPasado} ${correctos} registros.`,
      });
    }
    if (fallidos) {
      this.messageService.add({
        key: 'top-right',
        severity: 'warn',
        summary: this.textos().fallo,
        detail: `${fallidos} ${fallidos === 1 ? 'registro sigue' : 'registros siguen'} en la lista con el motivo.`,
        life: 8000,
      });
    } else {
      this.abierto.set(false);
    }
  }
}

const TEXTOS = {
  eliminar: {
    verbo: 'Eliminar', gerundio: 'Eliminando', unoPasado: 'Se eliminó', variosPasado: 'Se eliminaron',
    exito: 'Eliminación exitosa', fallo: 'No se pudieron eliminar todos', noSe: 'No se eliminó',
    aviso: 'Esta acción no se puede deshacer.',
  },
  desactivar: {
    verbo: 'Desactivar', gerundio: 'Desactivando', unoPasado: 'Se desactivó', variosPasado: 'Se desactivaron',
    exito: 'Desactivación exitosa', fallo: 'No se pudieron desactivar todos', noSe: 'No se desactivó',
    aviso: 'Quedarán inactivos; se pueden volver a activar al editarlos.',
  },
} as const;

/** Mensaje del back (409 y similares) o uno genérico. */
function mensajeError(e: any): string {
  const cuerpo = e?.error;
  const texto =
    (typeof cuerpo === 'string' && cuerpo) ||
    cuerpo?.message ||
    cuerpo?.mensaje ||
    cuerpo?.error ||
    (Array.isArray(cuerpo?.errors) ? cuerpo.errors.join(', ') : '');
  if (texto && typeof texto === 'string') return texto;
  if (e?.status === 409) return 'Se usa en otros registros.';
  if (e?.status === 404) return 'Ya no existe.';
  if (e?.status === 0) return 'Sin conexión con el servidor.';
  return 'Error del servidor.';
}
