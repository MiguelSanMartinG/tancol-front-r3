import { HttpClient } from '@angular/common/http';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Observable, map, of } from 'rxjs';

/**
 * Constancia de situación fiscal (CSF) de clientes y proveedores: documento opcional
 * con fecha de emisión y, si tiene, fecha de vigencia (Buzón 15).
 */
export interface ConstanciaFiscalDto {
  /** Nombre con el que el backend guardó el archivo. */
  archivo: string;
  /** 'yyyy-MM-dd' */
  fechaEmision: string | null;
  /** 'yyyy-MM-dd'; null si no tiene vigencia. */
  fechaVigencia: string | null;
}

const vigenciaRequerida: ValidatorFn = (g: AbstractControl): ValidationErrors | null =>
  g.get('tieneVigencia')?.value && !g.get('fechaVigencia')?.value ? { vigenciaRequerida: true } : null;

export function constanciaFiscalGrupo() {
  return new FormGroup(
    {
      archivo: new FormControl<string | null>(null),
      archivoNuevo: new FormControl<File | null>(null),
      fecha: new FormControl<Date | null>(null),
      tieneVigencia: new FormControl<boolean>(false, { nonNullable: true }),
      fechaVigencia: new FormControl<Date | null>(null),
    },
    { validators: vigenciaRequerida },
  );
}

export type ConstanciaFiscalGrupo = ReturnType<typeof constanciaFiscalGrupo>;

function aApi(fecha: Date | null | undefined): string | null {
  if (!(fecha instanceof Date) || isNaN(fecha.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
}

function deApi(valor: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

/** Valores para patchValue al editar. */
export function constanciaDesdeResponse(dto: ConstanciaFiscalDto | null | undefined) {
  return {
    archivo: dto?.archivo ?? null,
    archivoNuevo: null,
    fecha: deApi(dto?.fechaEmision),
    tieneVigencia: !!dto?.fechaVigencia,
    fechaVigencia: deApi(dto?.fechaVigencia),
  };
}

/**
 * Sube el archivo nuevo (si hay) a `{base}/documentos/archivo` y arma lo que va en el request.
 * Sin archivo (ni nuevo ni guardado) regresa null: el documento es opcional.
 */
export function prepararConstancia(
  http: HttpClient,
  base: 'cliente' | 'proveedor',
  grupo: ConstanciaFiscalGrupo,
): Observable<ConstanciaFiscalDto | null> {
  const v = grupo.getRawValue();
  const armar = (archivo: string | null): ConstanciaFiscalDto | null =>
    archivo ? { archivo, fechaEmision: aApi(v.fecha), fechaVigencia: v.tieneVigencia ? aApi(v.fechaVigencia) : null } : null;
  if (v.archivoNuevo instanceof File) {
    const body = new FormData();
    body.append('file', v.archivoNuevo);
    return http.post<{ fileName: string }>(`${base}/documentos/archivo`, body).pipe(map((r) => armar(r.fileName)));
  }
  return of(armar(v.archivo));
}
