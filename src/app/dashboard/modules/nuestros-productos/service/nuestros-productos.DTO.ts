export interface NuestrosProductosDTO{
      alias: string;
  /** Único (Buzón 22.1); null para quitarlo. */
  codigoBarras?: string | null;
  descripcion: string;
  idCategoriaComercial: string;
  idImagen: string;
  nombre: string;
  precio: number;
  sku: string;
  enabled?:boolean;
      unidadMedidaDefault:string;
  presentacion: number;

}