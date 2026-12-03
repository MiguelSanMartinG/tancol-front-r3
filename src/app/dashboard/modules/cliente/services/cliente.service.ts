import { Injectable, signal } from '@angular/core';
import { ClienteResponse } from './cliente.response';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { ClienteDTO } from './cliente.dto';
import { map, Observable, tap } from 'rxjs';
import { NativeFilters, NativeSort, filtersToParams, sortToParams } from '@shared/ui/native-table';
import { SKIP_LOADING, SKIP_ERROR_DIALOG } from '@core/auth.interceptor';
import type { ResultadoImportacion } from '@shared/components/import-file/import-file.component';

export interface ClientePageQuery {
  page: number;
  pageSize: number;
  search?: string;
  filters: NativeFilters;
  sort: NativeSort | null;
}

export interface ClientePageResponse {
  items: ClienteResponse[];
  total: number;
  page: number;
  pageSize: number;
}

export interface HistorialPrecioCliente {
  fecha: string;
  id: string;
  idProducto: string;
  operacionId: string;
  precioAnterior: number;
  precioNuevo: number;
  producto: string;
  tipoActualizacion: string;
  usuario: string;
}

@Injectable({ providedIn: 'root' })
export class ClienteApiService {
   listAll = signal<ClienteResponse[]>([]);
  constructor(private http: HttpClient) {}


  create(body: ClienteDTO) {
    return this.http.post<any>('cliente', body).pipe(
      tap((resp) => {
        console.log(resp);
        this.listAll.update((list) => [resp, ...list]);
      })
    );
  }

  /** Importación por lotes: de los nombres comerciales dados, los que ya existen. */
  importacionExistentes(nombres: string[]): Observable<{ valor: string; id: string }[]> {
    return this.http.post<{ valor: string; id: string }[]>('cliente/importacion/existentes', nombres, {
      context: new HttpContext().set(SKIP_LOADING, true),
    });
  }

  /** Importación por lotes: crea (o actualiza, si se pide) y devuelve el resultado de cada fila. */
  importar(lote: { actualizarExistentes: boolean; filas: { fila: number; datos: any }[] }): Observable<ResultadoImportacion[]> {
    return this.http.post<ResultadoImportacion[]>('cliente/importacion', lote, {
      context: new HttpContext().set(SKIP_LOADING, true),
    });
  }

  getAll(): Observable<ClienteResponse[]> {
    return this.http.get<ClienteResponse[]>('cliente').pipe(
      tap((resp) => {
        this.listAll.set(resp);
      })
    );
  }

  getPage(query: ClientePageQuery): Observable<ClientePageResponse> {
    let params = new HttpParams()
      .set('page', String(query.page))
      .set('pageSize', String(query.pageSize));
    if (query.search) params = params.set('search', query.search);
    const tableParams = {
      ...filtersToParams(query.filters),
      ...sortToParams(query.sort),
    };
    for (const [key, value] of Object.entries(tableParams)) {
      params = params.set(key, value);
    }
    return this.http.get<ClientePageResponse>('cliente/page', {
      params,
      context: new HttpContext().set(SKIP_LOADING, true),
    });
  }

  /** Buzón 22.3: crédito del cliente (aproximado: aún no hay registro de abonos). */
  getCredito(id: string): Observable<CreditoClienteResponse> {
    return this.http.get<CreditoClienteResponse>(`cliente/${id}/credito`, {
      context: new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_DIALOG, true),
    });
  }

  getOne(id:string){
    return this.http.get<ClienteResponse>('cliente/'+id).pipe(
      tap((resp) => {
        return resp;
      })
    );
  }

  getUltimoNombreComercial(id: string): Observable<string> {
    return this.http.get<any>(`cliente/${id}/historial/nombre-comercial`).pipe(
      map((resp) => this.extractHistorialValue(resp))
    );
  }

  getUltimaRazonSocial(id: string): Observable<string> {
    return this.http.get<any>(`cliente/${id}/historial/razon-social`).pipe(
      map((resp) => this.extractHistorialValue(resp))
    );
  }

  getHistorialPrecios(id: string): Observable<HistorialPrecioCliente[]> {
    return this.http.get<HistorialPrecioCliente[]>(`cliente/${id}/historial/precios`);
  }

  exists(filtro: any): Observable<boolean> {
  const query = new URLSearchParams(filtro).toString();
  return this.http.get<{ exists: boolean }>(`/cliente/exists?${query}`).pipe(
    map(res => res.exists)
  );
}




  getAllFilter(
    params = '',
    headers = {}
  ): Observable<any[]> {
    return this.http.get<any[]>(
      'cliente' + params,
      {
        headers: headers,
      }
    );
  }

  update(body: ClienteDTO, id: string) {
    return this.http.put<ClienteResponse>('cliente/' + id, body).pipe(
      tap((resp) => {
        this.listAll.update((list) => {
          const filter = list.filter((row) => row.id != id);
          return [resp, ...filter];
        });
      })
    );
  }
  delete(id: string) {
    return this.http.delete<ClienteResponse>('cliente/' + id).pipe(
      tap((resp) => {
        this.listAll.update((list) => {
          const filter = list.filter((row) => row.id != id);
          return [...filter];
        });
      })
    );
  }

  private extractHistorialValue(resp: any): string {
    if (resp === null || resp === undefined) {
      return '-';
    }

    if (typeof resp === 'string') {
      const value = resp.trim();
      return value || '-';
    }

    if (Array.isArray(resp)) {
      if (!resp.length) {
        return '-';
      }

      const latest = [...resp].sort((a, b) => {
        const dateA = this.extractHistorialDate(a);
        const dateB = this.extractHistorialDate(b);
        return dateA - dateB;
      }).at(-1);

      return this.extractHistorialValue(latest);
    }

    const value =
      resp.valor ??
      resp.value ??
      resp.nombreComercial ??
      resp.razonSocial ??
      resp.nombre ??
      resp.descripcion ??
      resp.historial ??
      resp.data;

    if (typeof value === 'string') {
      const normalized = value.trim();
      return normalized || '-';
    }

    if (value !== undefined && value !== null) {
      return String(value);
    }

    return '-';
  }

  private extractHistorialDate(item: any): number {
    if (item === null || item === undefined) {
      return 0;
    }

    if (typeof item === 'string' || typeof item === 'number') {
      const parsed = new Date(item);
      return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
    }

    const rawDate =
      item.fecha ??
      item.createdAt ??
      item.updatedAt ??
      item.fechaCreacion ??
      item.fechaModificacion ??
      item.date ??
      item.timestamp;

    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }
}

/** GET cliente/{id}/credito (Buzón 22.3). Sin límite, `limite` y `disponible` llegan en null. */
export interface CreditoClienteResponse {
  limite: number | null;
  saldo: number;
  disponible: number | null;
  vencido: number;
}
