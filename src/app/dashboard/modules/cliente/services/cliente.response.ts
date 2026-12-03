import { ConstanciaFiscalDto } from '@shared/components/constancia-fiscal/constancia-fiscal';
import { ChoferBase, ProductoBase, VehiculosBase } from "../../rutas/services/rutas.response";

export interface ClienteResponse {
    /** Constancia de situación fiscal (opcional, Buzón 15). */
    constanciaFiscal?: ConstanciaFiscalDto | null;
  id: string;
  nombreComercial: string;
    noCliente: number;
  tipoContribuyente?: string;
  tipoDeCliente: TipoDeCliente;
  tipoPago: string;
  diasDeCredito: number;
  /** Buzón 22.3; null = sin límite. */
  limiteCredito?: number | null;
  correo: string;
  telefono: string;
  fechaAlta: string;
  informacionFiscal: InformacionFiscal;
  createdAt: string;
  updatedAt: string;
  enabled: boolean;
  esEmpleado?: boolean;
  rutaAsociada: RutaAsociada;
  comentario?: any;
  /** Buzón 20: alta desde la liquidación pendiente de completar. */
  origenRegistro?: string | null;
  registroIncompleto?: boolean | null;
  historialNombresComerciales?: string[];
  historialRazonesSociales?: string[];
}

export interface RutaAsociada {
  id: string;
  nombre: string;
  numero: string;
  notaAsignada: string;
  choferBase: ChoferBase;
  productoBase: ProductoBase;
  vehiculosBase: VehiculosBase;
  empleadosAsignados: ChoferBase[];
  enabled: boolean;
  cratedAt: string;
  updatedAt: string;
}

export interface InformacionFiscal {
  tipoContribuyente: string;
  razonSocial: string;
  rfc: string;
  codigoPostal: string;
  tipoVialidad: string;
  nombreVialidad: string;
  numeroExterior: string;
  numeroInterior: string;
  colonia: string;
  localidad: string;
  municipio: string;
  entidadFederativa: string;
  calle1: string;
  calle2: string;
}

export interface TipoDeCliente {
  nombre: string;
  alias: string;
  idTipoCliente: string;
  createdAt: string;
  updatedAt: string;
  enabled: boolean;
}

/** Comentario con el que la liquidación da de alta clientes (antes de Buzón 20 era la única marca). */
export const COMENTARIO_CLIENTE_DESDE_LIQUIDACION = 'CREADO DESDE LIQUIDACION';

/** Cliente dado de alta desde la liquidación que todavía falta completar. */
export function clientePorCompletar(c: { registroIncompleto?: boolean | null; comentario?: unknown } | null | undefined): boolean {
  if (!c) return false;
  if (c.registroIncompleto != null) return !!c.registroIncompleto;
  return String(c.comentario ?? '').trim().toUpperCase() === COMENTARIO_CLIENTE_DESDE_LIQUIDACION;
}
