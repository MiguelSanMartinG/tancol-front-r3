import { Component, input, signal, viewChild } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { Menu, MenuModule } from 'primeng/menu';
import { TooltipModule } from 'primeng/tooltip';

/** Clase para la acción «Eliminar» dentro del menú (en rojo, siempre al final). */
export const ACCION_PELIGRO = 'tc-menu-peligro';

/**
 * Botón de tres puntos para las acciones de un renglón que no caben como botón.
 * En la tabla quedan Editar y Ver detalle; el resto (y Eliminar al final) va aquí.
 * Las acciones se arman al abrir el menú con `crear(fila)`.
 */
@Component({
  selector: 'app-mas-acciones',
  imports: [ButtonModule, MenuModule, TooltipModule],
  template: `
    <p-button
      icon="fa-solid fa-ellipsis-vertical"
      severity="secondary"
      variant="outlined"
      ariaLabel="Más acciones"
      pTooltip="Más acciones"
      appendTo="body"
      tooltipStyleClass="tancol-tooltip"
      (onClick)="abrir($event)"
    />
    <p-menu #menu [model]="items()" [popup]="true" appendTo="body" styleClass="tc-menu-acciones" />
  `,
  host: { class: 'contents' },
})
export class MasAccionesComponent<T = any> {
  readonly crear = input.required<(fila: T) => MenuItem[]>();
  readonly fila = input.required<T>();

  protected readonly items = signal<MenuItem[]>([]);
  private readonly menu = viewChild.required<Menu>('menu');

  protected abrir(event: Event): void {
    this.items.set(this.crear()(this.fila()));
    this.menu().toggle(event);
  }
}
