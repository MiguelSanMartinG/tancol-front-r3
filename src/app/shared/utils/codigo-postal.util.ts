import { DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { CodigoPostalService, InfoCodigoPostal } from '@core/services/codigo-postal.service';

/** Nombres de los controles que se llenan con el código postal. */
export interface CamposCodigoPostal {
  cp: string;
  colonia?: string;
  localidad?: string;
  municipio?: string;
  estado?: string;
}

export interface AutollenadoCodigoPostal {
  /** Colonias del CP para sugerir en el campo Colonia. */
  readonly colonias: ReturnType<typeof signal<string[]>>;
  /** buscando · encontrado · no-encontrado · error (no se pudo consultar) · null (sin CP de 5 dígitos). */
  readonly estado: ReturnType<typeof signal<'buscando' | 'encontrado' | 'no-encontrado' | 'error' | null>>;
  readonly info: ReturnType<typeof signal<InfoCodigoPostal | null>>;
}

/**
 * Al capturar un CP de 5 dígitos sugiere estado, municipio, localidad y colonia.
 * Solo escribe en campos vacíos o que él mismo llenó antes: lo que el usuario capturó
 * (o lo guardado al editar) no se pisa. La colonia se llena solo si el CP tiene una;
 * si tiene varias, se ofrecen como sugerencias.
 */
export function autollenarCodigoPostal(
  grupo: AbstractControl,
  campos: CamposCodigoPostal,
  servicio: CodigoPostalService,
  destroyRef: DestroyRef,
): AutollenadoCodigoPostal {
  const colonias = signal<string[]>([]);
  const estado = signal<'buscando' | 'encontrado' | 'no-encontrado' | 'error' | null>(null);
  const info = signal<InfoCodigoPostal | null>(null);
  const puestos = new Map<string, string>();
  let turno = 0;

  const poner = (nombre: string | undefined, valor: string) => {
    if (!nombre) return;
    const control = grupo.get(nombre);
    if (!control) return;
    const actual = (control.value ?? '').toString().trim();
    if (actual && puestos.get(nombre) !== actual) return; // lo capturó el usuario
    if (actual === valor) { puestos.set(nombre, valor); return; }
    control.setValue(valor);
    control.markAsDirty();
    puestos.set(nombre, valor);
  };

  const cp = grupo.get(campos.cp);
  cp?.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(async (valor) => {
    const limpio = (valor ?? '').toString().trim();
    const mio = ++turno;
    if (!/^\d{5}$/.test(limpio)) {
      estado.set(null);
      info.set(null);
      colonias.set([]);
      return;
    }
    estado.set('buscando');
    const encontrado = await servicio.buscar(limpio);
    if (mio !== turno) return;
    if (encontrado === 'error') {
      estado.set('error');
      info.set(null);
      colonias.set([]);
      return;
    }
    info.set(encontrado);
    if (!encontrado) {
      estado.set('no-encontrado');
      colonias.set([]);
      return;
    }
    estado.set('encontrado');
    const nombres = encontrado.asentamientos.map((a) => a.nombre);
    colonias.set(nombres);
    poner(campos.estado, encontrado.estado);
    poner(campos.municipio, encontrado.municipio);
    if (encontrado.ciudad) poner(campos.localidad, encontrado.ciudad);
    if (nombres.length === 1) {
      poner(campos.colonia, nombres[0]);
    } else if (campos.colonia) {
      // Varias colonias: si la que hay la puso el autollenado y no es de este CP, se borra para que elijan.
      const control = grupo.get(campos.colonia);
      const actual = (control?.value ?? '').toString().trim();
      if (control && actual && puestos.get(campos.colonia) === actual && !nombres.includes(actual)) {
        control.setValue('');
        puestos.delete(campos.colonia);
      }
    }
  });

  return { colonias, estado, info };
}
