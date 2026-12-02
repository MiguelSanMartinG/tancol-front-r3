export interface RolResponseDto {
  id: any;
  name: string;
  enabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Solo en GET rol/:id (buzón 17.5). */
  permisos?: PermisoRolDto[];
}

export interface PermisoRolDto {
  idModulo: string;
  modulo: string;
  ver: boolean;
  crear: boolean;
  editar: boolean;
  eliminar: boolean;
}
