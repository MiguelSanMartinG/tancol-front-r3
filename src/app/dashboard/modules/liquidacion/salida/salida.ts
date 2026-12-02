import { Component, inject, signal } from '@angular/core';
import { CanDeactivateFn, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

/** Pantallas de liquidación que avisan antes de salir con cambios sin guardar. */
export interface ConSalidaProtegida {
  hayCambiosSinGuardar(): boolean;
  confirmarSalida(): Promise<boolean>;
}

/** Estado de navegación para salir sin volver a preguntar (ya se confirmó o se guardó). */
export const SIN_CONFIRMAR_SALIDA = { sinConfirmarSalida: true };

/**
 * Avisa al salir de una liquidación con cambios: botón «Atrás» del navegador, gesto de regresar
 * (deslizar), menú lateral, migas de pan o cualquier otro enlace.
 */
export const salidaLiquidacionGuard: CanDeactivateFn<ConSalidaProtegida> = (componente) => {
  const navegacion = inject(Router).getCurrentNavigation();
  if (navegacion?.extras?.state?.['sinConfirmarSalida']) return true;
  if (!componente?.hayCambiosSinGuardar?.()) return true;
  return componente.confirmarSalida();
};

/** Diálogo «¿Salir de la liquidación?» con el mismo diseño que el de los formularios. */
@Component({
  selector: 'app-confirmar-salida',
  imports: [DialogModule, ButtonModule],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="!$event && responder(false)"
      [modal]="true"
      [closable]="false"
      [draggable]="false"
      [resizable]="false"
      appendTo="body"
      styleClass="form-exit-dialog"
      [style]="{ width: 'min(28rem, calc(100vw - 2rem))' }"
    >
      <ng-template #headless>
        <div class="form-exit-card" role="alertdialog" (keydown.escape)="responder(false)" aria-labelledby="salida-titulo" aria-describedby="salida-msg">
          <span class="form-exit-icon" aria-hidden="true"><i class="pi pi-exclamation-triangle"></i></span>
          <h3 id="salida-titulo">¿Salir de la liquidación?</h3>
          <p id="salida-msg">Tienes partidas o datos sin guardar. Si sales, se perderán.</p>
          <div class="form-exit-actions">
            <p-button label="Seguir aquí" severity="secondary" [outlined]="true" (onClick)="responder(false)" />
            <p-button label="Salir sin guardar" icon="pi pi-arrow-left" severity="warn" (onClick)="responder(true)" />
          </div>
        </div>
      </ng-template>
    </p-dialog>
  `,
})
export class ConfirmarSalidaComponent {
  protected readonly visible = signal(false);
  private resolver: ((valor: boolean) => void) | null = null;

  preguntar(): Promise<boolean> {
    this.resolver?.(false);
    this.visible.set(true);
    return new Promise<boolean>((resolve) => (this.resolver = resolve));
  }

  protected responder(valor: boolean): void {
    this.visible.set(false);
    this.resolver?.(valor);
    this.resolver = null;
  }
}
