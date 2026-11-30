import { AbstractControl } from '@angular/forms';

/** Pestaña de un formulario dividido en pestañas. */
export interface TabFormulario<T extends string = string> {
  id: T;
  label: string;
  icono: string;
  /** Controles que viven en la pestaña: si alguno es inválido, la pestaña se marca. */
  campos: string[];
}

/** La pestaña tiene campos obligatorios vacíos o inválidos. */
export function tabConErrores(formulario: AbstractControl | null | undefined, campos: string[]): boolean {
  if (!formulario) return false;
  return campos.some((nombre) => !!formulario.get(nombre)?.invalid);
}

export const CAMPOS_DOMICILIO_FISCAL = [
  'cp', 'tipoVialidad', 'nombreVialidad', 'numExt', 'numInt', 'colonia',
  'localidad', 'municipio', 'entidadFederativa', 'entreCalle', 'calle',
];
