import { ConstanciaFiscalDto } from '@shared/components/constancia-fiscal/constancia-fiscal';
export interface ProveedorCreateDto{
    /** Constancia de situación fiscal (opcional, Buzón 15). */
    constanciaFiscal?: ConstanciaFiscalDto | null;
    condicionPago: string;
    /** Solo con pago a crédito. */
    diasDeCredito?: number | null;
    correo: string;
    enabled: boolean;
    idsTipoProveedor: string[];
    idTipoProveedor?: string;
    informacionFiscal: InformacionFiscal;
    nombreComercial: string;
    telefono: string;
    // tipoContribuyente: string;
}

export interface InformacionFiscal {
    calle1:string;
    calle2:string;
    codigoPostal: string;
    colonia: string;
    entidadFederativa:string;
    localidad: string;
    municipio: string;
    nombreVialidad: string;
    numeroExterior: string;
    numeroInterior: string;
    razonSocial: string;
    rfc: string;
    tipoContribuyente: string;
    tipoVialidad: string;
  }
