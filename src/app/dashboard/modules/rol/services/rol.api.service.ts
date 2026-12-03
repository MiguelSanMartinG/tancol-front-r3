import { SKIP_ERROR_DIALOG } from '@core/auth.interceptor';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { tap, Observable } from 'rxjs';
import { RolCreateDto } from './dtos/rol.create.dto';
import { RolResponseDto } from './dtos/rol.response.dto';

@Injectable({ providedIn: 'root' })
export class RolApiService {
  listAll = signal<RolResponseDto[]>([]);
  constructor(private http: HttpClient) {}

  /** Roles con permisos incompletos por módulo (Buzón 21): revisar antes de activar más módulos. */
  reportePermisosIncompletos() {
    return this.http.get<PermisoIncompletoDto[]>('rol/reporte-permisos-incompletos', {
      context: new HttpContext().set(SKIP_ERROR_DIALOG, true),
    });
  }

  create(body: RolCreateDto) {
    return this.http.post<RolResponseDto>('rol', body).pipe(
      tap((resp) => {
        this.listAll.update((list) => [resp, ...list]);
      })
    );
  }

  getAll(): Observable<RolResponseDto[]> {
    return this.http.get<RolResponseDto[]>('rol').pipe(
      tap((resp) => {
        this.listAll.set(resp);
      })
    );
  }

  getOne(id: string) {
    return this.http.get<RolResponseDto>('rol/' + id);
  }

  getAllFilter(params = '', headers = {}): Observable<RolResponseDto[]> {
    return this.http.get<RolResponseDto[]>('rol' + params, { headers: headers });
  }

  update(body: RolCreateDto, id: any) {
    return this.http.put<RolResponseDto>('rol/' + id, body).pipe(
      tap((resp) => {
        this.listAll.update((list) => {
          const filter = list.filter((row) => row.id != +id);
          return [resp, ...filter];
        });
      })
    );
  }

  delete(id: string) {
    return this.http.delete<RolResponseDto>('rol/' + id).pipe(
      tap(() => {
        this.listAll.update((list) => list.filter((row) => row.id != +id));
      })
    );
  }
}

export interface PermisoIncompletoDto {
  rolId: number;
  rol: string;
  moduloId: string;
  modulo: string;
  rutaModulo: string | null;
  canRead: boolean;
  canWrite: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** Acciones sin permiso: «registrar», «editar», «eliminar». */
  falta: string[];
  empleadosActivos: number;
}
