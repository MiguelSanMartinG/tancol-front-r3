import { ConstanciaFiscalDto } from '@shared/components/constancia-fiscal/constancia-fiscal';
export interface ClienteDTO {
    /** Constancia de situación fiscal (opcional, Buzón 15). */
    constanciaFiscal?: ConstanciaFiscalDto | null;
    comentario:string;
    correo?: string;
    diasDeCredito?: number;
    /** Buzón 22.3; null = sin límite. */
    limiteCredito?: number | null;
    fechaAlta: string;
    idTipoDeCliente: string;
    informacionFiscal?: InformacionFiscal;
    nombreComercial: string;
    telefono?: string;
    tipoPago: string;
    idRuta: string;
    /** Dónde se dio de alta (Buzón 20). */
    origenRegistro?: 'CATALOGO' | 'LIQUIDACION' | 'IMPORTACION';
    /** Alta rápida (p. ej. desde la liquidación) que falta completar en Clientes. Se apaga al guardarlo desde Clientes. */
    registroIncompleto?: boolean;
  }
  
  export interface InformacionFiscal {
    calle1: string;
    calle2: string;
    codigoPostal: string;
    colonia: string;
    entidadFederativa: string;
    localidad: string;
    municipio: string;
    nombreVialidad: string;
    numeroExterior: string;
    numeroInterior: string;
    razonSocial: string;
    rfc: string;
    tipoContribuyente: string |null ;
    tipoVialidad: string;
  }