import { Component, computed, input } from '@angular/core';

/** Un dato de la tarjeta. `lista` muestra todos los valores (p. ej. una selección múltiple) como etiquetas. */
export interface CampoDetalle {
  etiqueta: string;
  valor?: string | number | null;
  lista?: string[] | null;
  /** Ocupa todo el ancho de la sección (descripciones, listas largas). */
  completo?: boolean;
}

export interface SeccionDetalle {
  titulo: string;
  icono?: string;
  campos: CampoDetalle[];
}

/** Fecha y hora corta en español: «12 nov 2026, 14:05». */
export function fechaDetalle(valor?: string | Date | null): string | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Tarjeta de solo consulta para «Ver detalle»: todos los datos del registro ordenados por secciones,
 * con las selecciones múltiples completas (no solo la primera, como en un campo deshabilitado).
 */
@Component({
  selector: 'app-tarjeta-detalle',
  templateUrl: './tarjeta-detalle.component.html',
  styleUrl: './tarjeta-detalle.component.scss',
})
export class TarjetaDetalleComponent {
  readonly titulo = input<string | null | undefined>('');
  readonly subtitulo = input<string | null | undefined>('');
  readonly icono = input('fa-solid fa-file-lines');
  /** `true` Activo, `false` Inactivo, `null` sin estado. */
  readonly activo = input<boolean | null | undefined>(null);
  readonly creado = input<string | Date | null | undefined>(null);
  readonly actualizado = input<string | Date | null | undefined>(null);
  readonly secciones = input<SeccionDetalle[]>([]);
  readonly cargando = input(false);

  protected readonly creadoTexto = computed(() => fechaDetalle(this.creado()));
  protected readonly actualizadoTexto = computed(() => fechaDetalle(this.actualizado()));

  protected vacio(valor: CampoDetalle['valor']): boolean {
    return valor === null || valor === undefined || String(valor).trim() === '';
  }
}

/** Nombres completos de una lista de empleados, ordenados; marca los inactivos. */
export function nombresEmpleados(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  return (lista as { nombre?: string | null; apellidoPaterno?: string | null; apellidoMaterno?: string | null; enabled?: boolean | null }[])
    .map((e) => {
      const nombre = [e?.nombre, e?.apellidoPaterno, e?.apellidoMaterno].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      return nombre && e?.enabled === false ? `${nombre} (inactivo)` : nombre;
    })
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'es'));
}
