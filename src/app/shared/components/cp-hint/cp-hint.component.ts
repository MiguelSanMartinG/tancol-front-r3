import { Component, input } from '@angular/core';
import { AutollenadoCodigoPostal } from '@shared/utils/codigo-postal.util';

/** Texto bajo el campo Código postal: qué se encontró y cuántas colonias tiene. */
@Component({
  selector: 'app-cp-hint',
  template: `
    @switch (cp().estado()) {
      @case ('buscando') { <small class="cp-hint"><i class="pi pi-spin pi-spinner"></i> Buscando código postal…</small> }
      @case ('encontrado') {
        @if (cp().info(); as info) {
          <small class="cp-hint is-ok"><i class="pi pi-map-marker"></i> {{ info.municipio }}, {{ info.estado }} · {{ info.asentamientos.length }} {{ info.asentamientos.length === 1 ? 'colonia' : 'colonias' }}</small>
        }
      }
      @case ('error') { <small class="cp-hint"><i class="pi pi-info-circle"></i> No se pudieron sugerir los datos del código postal; captúralos a mano.</small> }
      @case ('no-encontrado') { <small class="cp-hint is-warn"><i class="pi pi-info-circle"></i> No encontramos este código postal; captura los datos a mano.</small> }
    }
  `,
  styles: [`
    :host { display: block; }
    .cp-hint { display: flex; align-items: center; gap: 6px; margin-top: 4px; color: var(--tct-657995, #657995); font-size: 12px; }
    .cp-hint.is-ok { color: var(--tct-0f766e, #0f766e); }
    .cp-hint.is-warn { color: var(--tct-b45309, #b45309); }
  `],
})
export class CpHintComponent {
  readonly cp = input.required<AutollenadoCodigoPostal>();
}
