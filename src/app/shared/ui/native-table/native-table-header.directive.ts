import { Directive, Input, TemplateRef } from '@angular/core';

/** Contenido propio para el encabezado de una columna (p. ej. la casilla «seleccionar todos»). */
@Directive({
  selector: 'ng-template[tcNativeTableHeader]',
  standalone: true,
})
export class TcNativeTableHeaderDirective {
  @Input('tcNativeTableHeader') columnId = '';

  constructor(readonly template: TemplateRef<any>) {}
}
