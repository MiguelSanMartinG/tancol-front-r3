import { Component, inject, input, model, output } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { BotonCancelarComponent } from '../boton-cancelar/boton-cancelar.component';

/**
 * Ventana flotante de los catálogos chicos (1 a 4 campos): título, formulario y
 * acciones Cancelar / Guardar siempre en el mismo lugar.
 *
 * - `routed`: el formulario vive en una ruta hija de la lista (`principal/crear`,
 *   `principal/actualizar/:id`); al cerrar regresa a la lista.
 * - Sin `routed`, se controla con `[(visible)]` y avisa con `closed`.
 */
@Component({
  selector: 'app-form-dialog',
  imports: [DialogModule, ButtonModule, BotonCancelarComponent],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="!$event && cerrar()"
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [closeOnEscape]="true"
      [blockScroll]="true"
      appendTo="body"
      styleClass="tc-form-dialog"
      [style]="{ width: 'min(' + width() + ', calc(100vw - 2rem))' }"
    >
      <ng-template #header>
        <div class="tc-form-dialog__head">
          <span class="tc-form-dialog__title">{{ titulo() }}</span>
          @if (subheader()) {
            <span class="tc-form-dialog__sub">{{ subheader() }}</span>
          }
        </div>
      </ng-template>

      <div class="tc-form-dialog__body">
        <ng-content />
      </div>

      <ng-template #footer>
        <div class="tc-form-dialog__actions">
          <app-boton-cancelar [confirm]="dirty()" (exit)="cerrar()" />
          <p-button
            [label]="saveLabel()"
            icon="pi pi-save"
            styleClass="form-save-button"
            [disabled]="saveDisabled()"
            [loading]="saving()"
            (onClick)="save.emit()"
          />
        </div>
      </ng-template>
    </p-dialog>
  `,
})
export class FormDialogComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly titulo = input.required<string>({ alias: 'header' });
  readonly subheader = input<string>('');
  readonly width = input('34rem');
  readonly visible = model(true);
  readonly routed = input(false);
  readonly saveLabel = input('Guardar');
  readonly saveDisabled = input(false);
  readonly saving = input(false);
  /** Hay datos capturados: Cancelar pide confirmación. */
  readonly dirty = input(false);

  readonly save = output<void>();
  readonly closed = output<void>();

  cerrar(): void {
    this.visible.set(false);
    this.closed.emit();
    if (this.routed()) {
      // Regresa a la lista: sube tantos segmentos como tenga la ruta del formulario.
      const niveles = Math.max(1, this.route.snapshot.url.length);
      this.router.navigate([Array(niveles).fill('..').join('/')], { relativeTo: this.route });
    }
  }
}
