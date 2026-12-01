export interface SistemaAlmacenamientoCreateDto {
  nombre: string;
  alias: string;
  /** Capacidad del sistema (opcional). */
  capacidad?: number | null;
  /** Departamento al que pertenece (opcional). */
  idDepartamento?: string | null;
}
