export interface SistemaAlmacenamientoResponseDto {
  alias: string;
  capacidad?: number | null;
  departamento?: { idDepartamento: string; nombre: string } | null;
  createdAt: string;
  enabled: boolean;
  id: string;
  nombre: string;
  updatedAt: string;
}
