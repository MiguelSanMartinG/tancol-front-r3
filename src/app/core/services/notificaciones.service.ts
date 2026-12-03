import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_ERROR_DIALOG, SKIP_LOADING } from '@core/auth.interceptor';
import { computed, Injectable, inject, signal } from '@angular/core';

export interface Notificacion {
  id: string;
  titulo: string;
  mensaje: string;
  tipo: string;
  leida: boolean;
  asignacionId?: string | null;
  clienteId?: string | null;
  metaVentaId?: string | null;
  productoId?: string | null;
  /** Empleado del aviso (documentos con vigencia). */
  empleadoId?: string | null;
  periodoInicio: string | null;
  periodoFin: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TipoNotificacion {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
}

/** Tipo de notificación que genera el back 2 días antes de la vigencia de un empleado Temporal/Practicante. */
export const TIPO_VIGENCIA_EMPLEADO = 'VIGENCIA_EMPLEADO_POR_VENCER';

/**
 * Inventario diario de insumos (2.ª etapa: el back los genera y se activan por rol en
 * Configuración → Roles de empleados → Permisos → «Notificaciones para este rol»).
 *
 * Textos que debe enviar el back en `mensaje` (el front los presenta en renglones):
 * - SOLICITUD_STOCK_NUEVA: «El área Producción solicitó 20 de Envase 20 L (SDS-00004) al Almacén Planta.»
 * - SOLICITUD_STOCK_RESPUESTA: «El Almacén Planta aceptó la solicitud SDS-00004 de Envase 20 L: entregará 20.»
 *   o «El Almacén Planta rechazó la solicitud SDS-00004 de Envase 20 L. Motivo: sin existencia.»
 * - DOTACION_INCOMPLETA: «Dotación incompleta en Producción: Bolsa de hielo 5 kg recibió 450 de 700 del Almacén Planta.»
 */
export const TIPO_SOLICITUD_STOCK_NUEVA = 'SOLICITUD_STOCK_NUEVA';
export const TIPO_SOLICITUD_STOCK_RESPUESTA = 'SOLICITUD_STOCK_RESPUESTA';
export const TIPO_DOTACION_INCOMPLETA = 'DOTACION_INCOMPLETA';
/**
 * Documento de un empleado vencido o por vencer (Buzón 12). Textos del back:
 * «El documento INE de Ana López venció el 18/11/2026.» / «El documento INE de Ana López vence en 5 días, el 18/11/2026.»
 */
export const TIPO_DOCUMENTO_EMPLEADO_VIGENCIA = 'DOCUMENTO_EMPLEADO_VIGENCIA';

/**
 * Cliente dado de alta desde una liquidación que falta completar (Buzón 20). Solo lo reciben los roles con
 * permiso en Clientes. Texto del back: «Se registró el cliente Abarrotes Lupita desde la liquidación TRS-26-01630
 * (ruta RP-05, por Ana López). Completa sus datos.» Trae `clienteId`.
 */
export const TIPO_CLIENTE_POR_COMPLETAR = 'CLIENTE_POR_COMPLETAR';

/** A dónde lleva el aviso al atenderlo. */
export interface DestinoNotificacion {
  etiqueta: string;
  ruta: string;
  queryParams?: Record<string, string>;
}

export interface PresentacionTipoNotificacion {
  /** Clase de PrimeIcons, p. ej. 'pi pi-calendar-clock'. */
  icono: string;
  etiqueta: string;
  /** Pantalla donde se atiende el aviso (opcional). */
  destino?: (n: Notificacion) => DestinoNotificacion | null;
}

const FOLIO_SOLICITUD = /SDS-\d+/;

function conFolio(n: Notificacion): Record<string, string> | undefined {
  const folio = n.mensaje?.match(FOLIO_SOLICITUD)?.[0];
  return folio ? { folio } : undefined;
}

const PRESENTACION_POR_DEFECTO: PresentacionTipoNotificacion = {
  icono: 'pi pi-exclamation-triangle',
  etiqueta: '',
};

/** Icono / etiqueta legible por tipo de notificación. Los tipos no listados usan el icono de alerta y su código. */
export const PRESENTACION_TIPOS_NOTIFICACION: Record<string, PresentacionTipoNotificacion> = {
  [TIPO_VIGENCIA_EMPLEADO]: { icono: 'pi pi-calendar-clock', etiqueta: 'Vigencia de empleado' },
  [TIPO_SOLICITUD_STOCK_NUEVA]: {
    icono: 'pi pi-send',
    etiqueta: 'Solicitud de stock',
    destino: (n) => ({ etiqueta: 'Atender solicitud', ruta: '/dashboard/principal/confirmacion-stock', queryParams: conFolio(n) }),
  },
  [TIPO_SOLICITUD_STOCK_RESPUESTA]: {
    icono: 'pi pi-inbox',
    etiqueta: 'Respuesta del almacén',
    destino: (n) => ({
      etiqueta: /acept/i.test(n.mensaje ?? '') ? 'Recibir y firmar' : 'Ver en inventario diario',
      ruta: '/dashboard/principal/inventario-diario',
      queryParams: conFolio(n),
    }),
  },
  [TIPO_DOCUMENTO_EMPLEADO_VIGENCIA]: {
    icono: 'pi pi-id-card',
    etiqueta: 'Documento de empleado',
    destino: (n) =>
      n.empleadoId
        ? { etiqueta: 'Ver documentos', ruta: `/dashboard/principal/empleados/actualizar/${n.empleadoId}`, queryParams: { tab: 'documentos' } }
        : { etiqueta: 'Ver empleados', ruta: '/dashboard/principal/empleados' },
  },
  [TIPO_CLIENTE_POR_COMPLETAR]: {
    icono: 'pi pi-user-plus',
    etiqueta: 'Cliente por completar',
    destino: (n) =>
      n.clienteId
        ? { etiqueta: 'Completar cliente', ruta: `/dashboard/principal/clientes/actualizar/${n.clienteId}` }
        : { etiqueta: 'Ver clientes', ruta: '/dashboard/principal/clientes/principal' },
  },
  [TIPO_DOTACION_INCOMPLETA]: {
    icono: 'pi pi-exclamation-triangle',
    etiqueta: 'Dotación incompleta',
    destino: () => ({ etiqueta: 'Ver inventario diario', ruta: '/dashboard/principal/inventario-diario' }),
  },
};

/** Pantalla donde se atiende la notificación, si su tipo tiene una. */
export function destinoNotificacion(n: Notificacion): DestinoNotificacion | null {
  return PRESENTACION_TIPOS_NOTIFICACION[n.tipo]?.destino?.(n) ?? null;
}

export function presentacionTipoNotificacion(tipo: string | null | undefined): PresentacionTipoNotificacion {
  const conocido = tipo ? PRESENTACION_TIPOS_NOTIFICACION[tipo] : undefined;
  return conocido ?? { ...PRESENTACION_POR_DEFECTO, etiqueta: tipo ?? '' };
}

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private http = inject(HttpClient);
  notificaciones = signal<Notificacion[]>([]);
  pendientes = computed(() => this.notificaciones().filter((item) => !item.leida));
  noLeidas = computed(() => this.pendientes().length);
  /** Notificaciones no leídas de vigencia de empleado por vencer. */
  vigenciasPorVencer = computed(() => this.pendientes().filter((item) => item.tipo === TIPO_VIGENCIA_EMPLEADO));

  listarTipos() {
    return this.http.get<TipoNotificacion[]>('notificaciones/tipos');
  }

  listarTiposPorRol(roleId: number) {
    return this.http.get<TipoNotificacion[]>(`notificaciones/roles/${roleId}`);
  }

  reemplazarTiposPorRol(roleId: number, tipos: string[]) {
    return this.http.put<TipoNotificacion[]>(`notificaciones/roles/${roleId}`, { tipos });
  }

  actualizarTipo(codigo: string, nombre: string, descripcion: string) {
    return this.http.put<TipoNotificacion>(`notificaciones/tipos/${codigo}`, { nombre, descripcion });
  }

  /** Notificaciones que llegaron en la última revisión (no en la primera carga). */
  readonly recientes = signal<Notificacion[]>([]);
  private conocidas: Set<string> | null = null;

  cargar() {
    this.http.get<Notificacion[]>('notificaciones').subscribe({
      next: (items) => this.recibir(items),
      error: () => this.notificaciones.set([]),
    });
  }

  /** Revisión en segundo plano: sin pantalla de carga ni aviso de error. */
  revisar() {
    const context = new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_DIALOG, true);
    this.http.get<Notificacion[]>('notificaciones', { context }).subscribe({
      next: (items) => this.recibir(items),
      error: () => undefined,
    });
  }

  private recibir(items: Notificacion[]) {
    const antes = this.conocidas;
    this.conocidas = new Set(items.map((i) => i.id));
    this.notificaciones.set(items);
    if (antes) {
      const nuevas = items.filter((i) => !antes.has(i.id) && !i.leida);
      if (nuevas.length) this.recientes.set(nuevas);
    }
  }

  marcarComoLeida(notificacion: Notificacion) {
    if (notificacion.leida) return;

    this.http.put<Notificacion>(`notificaciones/${notificacion.id}/leer`, {}).subscribe(() => {
      this.notificaciones.update((items) =>
        items.map((item) => item.id === notificacion.id ? { ...item, leida: true } : item)
      );
    });
  }

  marcarTodasComoLeidas() {
    for (const item of this.notificaciones()) {
      this.marcarComoLeida(item);
    }
  }
}
