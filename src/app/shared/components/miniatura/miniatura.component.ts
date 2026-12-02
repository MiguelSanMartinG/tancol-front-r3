import { Component, computed, input, signal } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { environment } from '../../../../environments/environment';

/**
 * Miniatura de la foto de un registro en las tablas de catálogos. Al hacer clic se abre en grande.
 * Con `expandible`, el clic la agranda y la contrae en su lugar (sin ventana).
 * Sin foto muestra un ícono gris.
 */
@Component({
  selector: 'app-miniatura',
  imports: [DialogModule],
  template: `
    @if (url(); as src) {
      <button type="button" class="mini" [class.is-expandible]="expandible()" [class.is-grande]="expandible() && abierta()" (click)="abierta.set(!abierta()); $event.stopPropagation()" [attr.aria-label]="(expandible() && abierta() ? 'Contraer foto de ' : 'Ver foto de ') + nombre()" [attr.aria-expanded]="expandible() ? abierta() : null">
        <img [src]="src" [alt]="'Foto de ' + nombre()" loading="lazy" (error)="fallo.set(true)" />
      </button>
      @if (!expandible()) {
      <p-dialog [visible]="abierta()" (visibleChange)="abierta.set($event)" [modal]="true" [dismissableMask]="true" [draggable]="false" [resizable]="false" appendTo="body" [header]="nombre()" styleClass="mini-dialog" [style]="{ width: 'min(720px, 94vw)' }">
        <img class="mini-grande" [src]="src" [alt]="'Foto de ' + nombre()" />
      </p-dialog>
      }
    } @else {
      <span class="mini is-vacia" aria-label="Sin foto"><i class="pi pi-image" aria-hidden="true"></i></span>
    }
  `,
  styles: [`
    :host { display: inline-flex; }
    .mini { display: grid; place-items: center; width: 38px; height: 38px; padding: 0; overflow: hidden; border: 1px solid var(--tcl-e3eaf2, #e3eaf2); border-radius: 8px; background: var(--tcb-f8fafc, #f8fafc); cursor: zoom-in; }
    .mini img { width: 100%; height: 100%; object-fit: cover; }
    .mini:focus-visible { outline: 2px solid rgb(7 157 204 / 45%); outline-offset: 1px; }
    .mini.is-expandible { transition: width .2s ease, height .2s ease, border-radius .2s ease; }
    .mini.is-grande { width: 132px; height: 132px; border-radius: 12px; cursor: zoom-out; }
    @media (prefers-reduced-motion: reduce) { .mini.is-expandible { transition: none; } }
    .mini.is-vacia { color: var(--tct-cbd5e1, #cbd5e1); cursor: default; font-size: 15px; }
    .mini-grande { display: block; width: 100%; max-height: 75vh; object-fit: contain; border-radius: 8px; }
  `],
})
export class MiniaturaComponent {
  readonly idImagen = input<string | null | undefined>(null);
  readonly nombre = input('');
  /** true: el clic agranda/contrae la foto en su lugar en vez de abrir una ventana. */
  readonly expandible = input(false);
  readonly abierta = signal(false);
  readonly fallo = signal(false);
  readonly url = computed(() => (this.idImagen() && !this.fallo() ? `${environment.apiUrl}images/${this.idImagen()}` : null));
}
