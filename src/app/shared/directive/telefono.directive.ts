import { Directive, ElementRef, HostListener, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** «5551234567» → «(555) 123 4567». Con menos dígitos arma lo que va; con más de 10 los deja como vienen. */
export function formatearTelefono(valor: string | null | undefined): string {
  const texto = (valor ?? '').toString();
  const d = texto.replace(/\D/g, '');
  if (!d) return '';
  if (d.length > 10) return texto;
  if (d.length <= 3) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)} ${d.slice(6)}`;
}

/** Para mostrar un teléfono guardado: con formato si tiene 10 dígitos; si no, tal como está. */
export function telefonoLegible(valor: string | null | undefined): string {
  const texto = (valor ?? '').toString().trim();
  return texto.replace(/\D/g, '').length === 10 ? formatearTelefono(texto) : texto;
}

/**
 * Máscara de teléfono: muestra «(LADA) 123 4567» mientras se escribe y guarda en el
 * formulario solo los 10 dígitos. Uso: `<input pInputText appTelefono formControlName="telefono" />`.
 * Es el «value accessor» del campo (Angular lo prefiere sobre el predeterminado).
 */
@Directive({
  selector: 'input[appTelefono]',
  host: { inputmode: 'tel', autocomplete: 'tel', maxlength: '14', placeholder: '(555) 123 4567' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TelefonoDirective), multi: true }],
})
export class TelefonoDirective implements ControlValueAccessor {
  private readonly el = inject(ElementRef<HTMLInputElement>).nativeElement as HTMLInputElement;
  private onChange: (valor: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(valor: unknown): void {
    this.el.value = formatearTelefono(valor as string);
  }

  registerOnChange(fn: (valor: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.el.disabled = deshabilitado;
  }

  @HostListener('input')
  alEscribir(): void {
    const digitos = this.el.value.replace(/\D/g, '').slice(0, 10);
    this.el.value = formatearTelefono(digitos);
    this.onChange(digitos);
  }

  @HostListener('blur')
  alSalir(): void {
    this.onTouched();
  }
}
