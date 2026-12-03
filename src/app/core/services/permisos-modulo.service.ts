import { Injectable, inject } from '@angular/core';
import { LocalStorageService } from '@shared/services/local-storage.service';

export type AccionPermiso = 'ver' | 'crear' | 'editar' | 'eliminar';

/**
 * Módulos que ya respetan los permisos por acción (ver, crear, editar, eliminar) del rol.
 * En los demás, cualquier permiso del módulo da acceso a todo, como antes. Se van agregando
 * después de revisar que los roles tengan bien marcados sus permisos, para no dejar sin acceso
 * a quien hoy captura con un rol de «solo ver».
 */
export const MODULOS_CON_PERMISO_POR_ACCION = new Set(['empleados']);

/** Último segmento de una ruta, sin parámetros: «/dashboard/principal/empleados» → «empleados». */
export function segmentoModulo(ruta: string | null | undefined): string {
  return String(ruta ?? '').split(/[?#]/)[0].split('/').filter(Boolean).at(-1) ?? '';
}

/** Acción que pide una ruta hija del módulo: crear/registrar, actualizar/editar o consulta. */
export function accionDeRuta(segmentos: string[]): AccionPermiso {
  if (segmentos.some((s) => s === 'crear' || s === 'registrar')) return 'crear';
  if (segmentos.some((s) => s === 'actualizar' || s === 'editar')) return 'editar';
  return 'ver';
}

/** Permisos del rol en sesión para cada acción de un módulo. */
@Injectable({ providedIn: 'root' })
export class PermisosModuloService {
  private readonly ls = inject(LocalStorageService);

  /** ¿El rol puede hacer `accion` en `modulo` (segmento de la ruta, p. ej. «empleados»)? */
  puede(modulo: string, accion: AccionPermiso): boolean {
    if (!MODULOS_CON_PERMISO_POR_ACCION.has(modulo)) return true;
    const perfil = (this.ls.getProfiles() ?? []).find((p: any) => segmentoModulo(p?.module?.ruta) === modulo);
    if (!perfil) return false;
    switch (accion) {
      case 'crear':
        return !!perfil.canWrite;
      case 'editar':
        return !!perfil.canUpdate;
      case 'eliminar':
        return !!perfil.canDelete;
      default:
        return !!(perfil.canRead || perfil.canWrite || perfil.canUpdate || perfil.canDelete);
    }
  }

  /** Los cuatro permisos de un módulo, para la plantilla. */
  de(modulo: string): Record<AccionPermiso, boolean> {
    return {
      ver: this.puede(modulo, 'ver'),
      crear: this.puede(modulo, 'crear'),
      editar: this.puede(modulo, 'editar'),
      eliminar: this.puede(modulo, 'eliminar'),
    };
  }
}
