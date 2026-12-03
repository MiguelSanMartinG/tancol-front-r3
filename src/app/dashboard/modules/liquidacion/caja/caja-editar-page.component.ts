import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { BotonCuentaComponent } from '@shared/components/boton-cuenta/boton-cuenta.component';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { NoNegativosDirective } from '@shared/directive/noNegativos.directive';
import { ActualizarComponent } from '../actualizar/actualizar.component';
import { ConfirmarLiquidacionComponent } from '../confirmar/confirmar-liquidacion.component';
import { ConfirmarSalidaComponent } from '../salida/salida';
import { CajaFormComponent } from './caja-form.component';

/**
 * PROPUESTA · Abrir una liquidación existente (pendiente, de la bitácora de ventas, finalizada o cancelada) en la caja.
 * Hereda de `ActualizarComponent` la carga, el guardado, «Liquidar» con 4 s, el aviso al salir y las cancelaciones
 * de partida y de liquidación (con sus diálogos y reglas). Solo cambia la vista (`CajaFormComponent`).
 */
@Component({
  selector: 'app-liquidacion-caja-editar-page',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AppSharedModule,
    AppPrimengModule,
    HeaderComponent,
    BotonRegresarComponent,
    BotonCuentaComponent,
    NoNegativosDirective,
    CajaFormComponent,
    ConfirmarLiquidacionComponent,
    ConfirmarSalidaComponent,
  ],
  templateUrl: './caja-editar-page.component.html',
  styles: [`
    :host { display: block; }
    /* Sin gap: el toast y los diálogos (invisibles) no deben sumar espacio al final. */
    .caja-page { display: flex; flex-direction: column; }
    .caja-page__cab { margin-bottom: 14px; }
    .caja-page__cab { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .caja-page__titulo { display: flex; align-items: center; gap: 12px; }
    .caja-page__tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--tcb-fef3c7, #fef3c7); color: var(--tct-92400e, #92400e); font-size: 12px; font-weight: 600; }
  `],
})
export class CajaEditarPageComponent extends ActualizarComponent {
  /** Al cargar (o recargar) la liquidación, la caja empieza sin partida en captura ni edición pendiente. */
  override loadLiquidacion(): void {
    (this.liquidacionForm as unknown as CajaFormComponent | undefined)?.reiniciarCaptura?.();
    super.loadLiquidacion();
  }

  /** Folio de la liquidación abierta (se muestra en la barra de la caja). */
  get folioLiquidacion(): string {
    return String(this.formulario.getRawValue().folio ?? '');
  }

  private idCargado = '';

  constructor() {
    super();
    // Al abrir otra liquidación desde «Pendientes» se reutiliza la pantalla: se vuelve a cargar.
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      if (this.idCargado && id && id !== this.idCargado) {
        this.salidaPermitida = false;
        // Si la anterior estaba finalizada (formulario deshabilitado), la nueva debe poder editarse.
        this.formulario.enable({ emitEvent: false });
        this.formulario.get('folio')?.disable({ emitEvent: false });
        this.loadLiquidacion();
      }
      this.idCargado = id;
    });
  }
}
