import { Component, computed, effect, inject, input, model, output } from '@angular/core';
import { AbstractControl } from '@angular/forms';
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
          <span class="tc-form-dialog__icon" aria-hidden="true"><i [class]="icono()"></i></span>
          <div class="tc-form-dialog__text">
            <span class="tc-form-dialog__title">{{ tituloVisible() }}</span>
            @if (subheader()) {
              <span class="tc-form-dialog__sub">{{ subheader() }}</span>
            }
          </div>
        </div>
      </ng-template>

      <div class="tc-form-dialog__body">
        <ng-content />
      </div>

      <ng-template #footer>
        <div class="tc-form-dialog__actions">
          @if (!soloLectura()) {
            <span class="tc-form-dialog__required"><b>*</b> Campos obligatorios</span>
          }
          <app-boton-cancelar [label]="soloLectura() ? 'Cerrar' : 'Cancelar'" [confirm]="dirty() && !soloLectura()" (exit)="cerrar()" />
          @if (!soloLectura()) {
          <p-button
            [label]="saveLabel()"
            icon="fa-solid fa-check"
            styleClass="form-save-button"
            [disabled]="saveDisabled()"
            [loading]="saving()"
            (onClick)="save.emit()"
          />
          }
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
  /** Ícono del encabezado (Font Awesome o PrimeIcons). */
  readonly icono = input('fa-solid fa-list');
  readonly width = input('34rem');
  readonly visible = model(true);
  readonly routed = input(false);
  readonly saveLabel = input('Guardar');
  readonly saveDisabled = input(false);
  readonly saving = input(false);
  /** Hay datos capturados: Cancelar pide confirmación. */
  readonly dirty = input(false);


  /** Modo consulta: el formulario se ve deshabilitado, sin Guardar, y Cancelar dice «Cerrar». */
  readonly soloLectura = input(false);
  /** Formulario a deshabilitar en modo consulta. */
  readonly formulario = input<AbstractControl | null>(null);
  readonly tituloVisible = computed(() => (this.soloLectura() ? this.titulo().replace(/^Editar\b/, 'Consultar') : this.titulo()));
  private deshabilitadoPorConsulta = false;
  private readonly _modoConsulta = effect(() => {
    const form = this.formulario();
    if (!form) return;
    const consulta = this.soloLectura();
    // Se aplica al terminar el ciclo de dibujo: cambiar el estado del formulario a mitad del ciclo cambia
    // valores ya dibujados por la pantalla padre (p. ej. `formulario.invalid`) y Angular avisa NG0100.
    queueMicrotask(() => {
      if (consulta) {
        form.disable({ emitEvent: false });
        this.deshabilitadoPorConsulta = true;
      } else if (this.deshabilitadoPorConsulta) {
        form.enable({ emitEvent: false });
        this.deshabilitadoPorConsulta = false;
      }
    });
  });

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
