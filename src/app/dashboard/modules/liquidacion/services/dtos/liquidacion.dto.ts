export interface LiquidacionDTO {
  bloqueNota: string;
  /** MATUTINO, VESPERTINO o DOMINICAL; solo en rutas de autoservicio. */
  turno?: string | null;
  /** Buzón 22.4: conteo de efectivo de la caja. Sin el campo, el back conserva el guardado. */
  conteoEfectivo?: ConteoEfectivoDto;
  estado: string;
  fecha: string;
  idRuta: string;
  observaciones:string;
  partida: Partida[];
  totalizados: Totalizado[];
}

export interface Totalizado {
  choferes: Chofere[];
  idProducto: string;
  idTotalizado: string;
}

export interface Chofere {
  idEmpleado: string;
  total: number;
  ayudantes: Ayudantes[];
}

export interface Ayudantes{
    idEmpleado: string;
  total: number;
}

export interface Partida {
  cantidad: number;
  descuento:number;
  folio: number | null;
  formaPago: string;
  idCliente: string;
  idConceptoVenta: string;
  idPartida: string;
  idProducto: string;
  precio: number;
  factura:boolean;
}

export interface CancelarPartidaRequest {
  motivo: string;
  nuevaPartida: Partida;
}

/** Conteo de efectivo por denominación (Buzón 22.4). */
export interface ConteoEfectivoDto {
  /** Denominación → piezas, p. ej. { "500": 1, "100": 2 }. */
  denominaciones: Record<string, number>;
  total: number;
  /** Contado − total a liquidar (negativo = falta). */
  diferencia: number;
}
