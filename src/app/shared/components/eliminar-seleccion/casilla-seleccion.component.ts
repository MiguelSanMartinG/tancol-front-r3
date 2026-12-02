import { Component, computed, input } from '@angular/core';
import { SeleccionTabla } from './seleccion-tabla';

/**
 * Casilla de la columna 1.
 * - Con `fila`: marca o desmarca ese registro.
 * - Sin `fila` (en el encabezado): marca o desmarca todos los registros de la consulta actual.
 */
@Component({
  selector: 'app-casilla-seleccion',
  template: `
    @if (fila(); as f) {
      @if (seleccion().clave(f) !== null) {
        <input
          type="checkbox"
          class="cs"
          [attr.aria-label]="'Seleccionar ' + (seleccion().config.etiqueta(f) || 'registro')"
          [checked]="seleccion().esta(f)"
          (click)="$event.stopPropagation()"
          (change)="seleccion().alternar(f, $any($event.target).checked)"
        />
      }
    } @else {
      @if (seleccion().cargandoTodos()) {
        <i class="fa-solid fa-spinner fa-spin cs-cargando" aria-label="Seleccionando todos"></i>
      } @else {
        <input
          type="checkbox"
          class="cs"
          [attr.aria-label]="estado() === 'todos' ? 'Quitar la selección de todos' : 'Seleccionar todos'"
          [title]="estado() === 'todos' ? 'Quitar la selección de todos' : 'Seleccionar todos'"
          [checked]="estado() === 'todos'"
          [indeterminate]="estado() === 'algunos'"
          [disabled]="!seleccion().config.total()"
          (click)="$event.stopPropagation()"
          (change)="alternarTodos()"
        />
      }
    }
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; justify-content: center; }
    .cs { width: 18px; height: 18px; margin: 0; cursor: pointer; accent-color: #ef4444; }
    .cs:disabled { cursor: default; opacity: .5; }
    .cs:focus-visible { outline: 2px solid #00afe6; outline-offset: 2px; }
    .cs-cargando { color: #64748b; }
  `],
})
export class CasillaSeleccionComponent<T = any> {
  readonly seleccion = input.required<SeleccionTabla<T>>();
  readonly fila = input<T | null>(null);
  /** Registros cargados en la tabla (solo para la casilla del encabezado). */
  readonly filas = input<readonly T[]>([]);

  protected readonly estado = computed(() => this.seleccion().estadoTodos(this.filas()));

  protected alternarTodos(): void {
    if (this.estado() === 'todos') this.seleccion().desmarcarTodos(this.filas());
    else this.seleccion().marcarTodos(this.filas());
  }
}
