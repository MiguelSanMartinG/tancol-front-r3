import { computed, signal } from '@angular/core';
import { NativeColumn } from '@shared/ui/native-table';
import { Observable } from 'rxjs';

/** Cómo identificar, mostrar y eliminar un registro de la tabla. */
export interface ConfigSeleccion<T> {
  /** Id único del registro. */
  clave: (fila: T) => string | number | null | undefined;
  /** Texto principal en la lista de eliminación (p. ej. el nombre). */
  etiqueta: (fila: T) => string | null | undefined;
  /** Texto secundario opcional (p. ej. alias o SKU). */
  detalle?: (fila: T) => string | null | undefined;
  /** Llamada al back que elimina un registro. */
  eliminar: (fila: T) => Observable<unknown>;
  /** Todos los registros con la búsqueda y filtros actuales (para «seleccionar todos»). */
  cargarTodos: () => Observable<T[]>;
  /** Total de registros con la búsqueda y filtros actuales. */
  total: () => number;
  /** Orden opcional para eliminar (p. ej. hijas antes que su padre). Por defecto, el orden en que se marcaron. */
  ordenEliminar?: (a: T, b: T) => number;
}

/** Columna 1 de las tablas con selección múltiple. */
export const COLUMNA_SELECCION: NativeColumn<any> = {
  id: 'seleccion',
  label: 'Seleccionar',
  width: 48,
  minWidth: 48,
  maxWidth: 48,
  resizable: false,
  sortable: false,
  tooltip: false,
  pinnable: false,
  align: 'center',
};

/**
 * Registros marcados para eliminar. Se conservan aunque cambien la búsqueda, los filtros o el orden de la tabla,
 * así se puede armar la lista en varias búsquedas.
 */
export class SeleccionTabla<T> {
  readonly marcados = signal(new Map<string, T>());
  /** Motivo por el que no se pudo eliminar un registro (se queda en la lista). */
  readonly errores = signal(new Map<string, string>());
  readonly cantidad = computed(() => this.marcados().size);
  readonly cargandoTodos = signal(false);

  constructor(readonly config: ConfigSeleccion<T>) {}

  clave(fila: T | null | undefined): string | null {
    if (!fila || (fila as { placeholder?: boolean }).placeholder) return null;
    const valor = this.config.clave(fila);
    return valor == null || valor === '' ? null : String(valor);
  }

  esta(fila: T | null | undefined): boolean {
    const clave = this.clave(fila);
    return clave != null && this.marcados().has(clave);
  }

  alternar(fila: T, marcado: boolean): void {
    const clave = this.clave(fila);
    if (clave == null) return;
    this.marcados.update((actual) => {
      const siguiente = new Map(actual);
      if (marcado) siguiente.set(clave, fila);
      else siguiente.delete(clave);
      return siguiente;
    });
    if (!marcado) this.quitarError(clave);
  }

  quitar(clave: string): void {
    this.marcados.update((actual) => {
      const siguiente = new Map(actual);
      siguiente.delete(clave);
      return siguiente;
    });
    this.quitarError(clave);
  }

  vaciar(): void {
    this.ultimoTodos = null;
    this.marcados.set(new Map());
    this.errores.set(new Map());
  }

  /** Claves de la última vez que se marcaron todos (cuando la tabla aún no tenía todo cargado). */
  private ultimoTodos: Set<string> | null = null;

  /** Estado de la casilla del encabezado respecto a los registros de la consulta actual. */
  estadoTodos(filasCargadas: readonly T[]): 'ninguno' | 'algunos' | 'todos' {
    const marcados = this.marcados();
    const claves = this.claves(filasCargadas);
    const marcadas = claves.filter((c) => marcados.has(c)).length;
    if (!marcadas) return 'ninguno';
    if (marcadas < claves.length) return 'algunos';
    if (claves.length >= this.config.total()) return 'todos';
    const todos = this.ultimoTodos;
    const siguenTodos = !!todos && todos.size >= this.config.total() && claves.every((c) => todos.has(c)) && [...todos].every((c) => marcados.has(c));
    return siguenTodos ? 'todos' : 'algunos';
  }

  /** Marca todos los registros de la consulta actual (los pide al back si no están cargados). */
  marcarTodos(filasCargadas: readonly T[]): void {
    const cargadas = filasCargadas.filter((f) => this.clave(f) != null);
    if (cargadas.length >= this.config.total()) {
      this.agregar(cargadas);
      return;
    }
    this.cargandoTodos.set(true);
    this.config.cargarTodos().subscribe({
      next: (filas) => {
        this.agregar(filas);
        this.ultimoTodos = new Set(this.claves(filas));
      },
      complete: () => this.cargandoTodos.set(false),
      error: () => this.cargandoTodos.set(false),
    });
  }

  /** Desmarca los registros de la consulta actual. */
  desmarcarTodos(filasCargadas: readonly T[]): void {
    const claves = new Set(this.claves(filasCargadas));
    if (claves.size < this.config.total() && this.ultimoTodos) for (const c of this.ultimoTodos) claves.add(c);
    this.marcados.update((actual) => new Map([...actual].filter(([c]) => !claves.has(c))));
    this.errores.update((actual) => new Map([...actual].filter(([c]) => !claves.has(c))));
  }

  marcarError(clave: string, mensaje: string): void {
    this.errores.update((actual) => new Map(actual).set(clave, mensaje));
  }

  private quitarError(clave: string): void {
    if (!this.errores().has(clave)) return;
    this.errores.update((actual) => {
      const siguiente = new Map(actual);
      siguiente.delete(clave);
      return siguiente;
    });
  }

  private claves(filas: readonly T[]): string[] {
    return filas.map((f) => this.clave(f)).filter((c): c is string => c != null);
  }

  private agregar(filas: readonly T[]): void {
    this.marcados.update((actual) => {
      const siguiente = new Map(actual);
      for (const fila of filas) {
        const clave = this.clave(fila);
        if (clave != null) siguiente.set(clave, fila);
      }
      return siguiente;
    });
  }
}
