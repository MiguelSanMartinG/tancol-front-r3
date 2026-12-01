import { ConstanciaFiscalDto } from '@shared/components/constancia-fiscal/constancia-fiscal';
import { CommonResponseDto } from '@core/common/common.response.dto';

export interface ProveedorResponseDto extends CommonResponseDto {
    /** Constancia de situación fiscal (opcional, Buzón 15). */
    constanciaFiscal?: ConstanciaFiscalDto | null;
  idProveedor: string;
  nombreComercial: string;
  nombreTipoProveedor: string;
  idTipoProveedor?: string;
  tiposProveedor?: { id: string; nombre: string; alias: string }[];
  condicionPago: string;
  diasDeCredito?: number | null;
  correo: string;
  telefono: string;
  infoFiscal: InfoFiscal;
  enabled: boolean;
}

export interface InfoFiscal {
  tipoContribuyente: string;
  razonSocial?: any;
  rfc: string;
  codigoPostal: string;
  tipoVialidad: string;
  nombreVialidad: string;
  numeroExterior: string;
  numeroInterior: string;
  colonia: string;
  localidad: string;
  municipio: string;
  entidadFederativa?: any;
  calle1?: any;
  calle2?: any;
}
