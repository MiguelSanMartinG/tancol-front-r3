import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ConfirmarLiquidacionComponent } from '../confirmar/confirmar-liquidacion.component';
import { RegistrarComponent } from '../registrar/registrar.component';
import { CajaFormComponent } from './caja-form.component';
import { ConfirmarSalidaComponent } from '../salida/salida';

/**
 * PROPUESTA · Registrar liquidación con diseño de caja.
 * Hereda de `RegistrarComponent` el armado del request, las validaciones de «Liquidar», el borrador
 * y la confirmación con el botón de 4 s. Solo cambia la vista (`CajaFormComponent`).
 */
@Component({
  selector: 'app-liquidacion-caja-page',
  imports: [CommonModule, AppPrimengModule, HeaderComponent, BotonRegresarComponent, CajaFormComponent, ConfirmarLiquidacionComponent, ConfirmarSalidaComponent],
  template: `
    <div class="caja-page">
      <div class="caja-page__cab">
        <div class="caja-page__titulo">
          <app-header label="Liquidación"></app-header>
          <span class="caja-page__tag" pTooltip="Diseño en prueba: guarda igual que «Registrar liquidación»." tooltipPosition="bottom" appendTo="body" tooltipStyleClass="tancol-tooltip">
            <i class="fa-solid fa-flask" aria-hidden="true"></i> Caja · propuesta
          </span>
        </div>
        <app-boton-regresar router="../principal" tooltip="Volver a liquidaciones" />
      </div>

      <app-liquidacion-caja
        #liquidacionForm
        [formulario]="formulario"
        [listaPartidas]="listaPartidas"
        [listadoChoferes]="listadoChoferes"
        (liquidar)="guardar()"
        (guardarBorrador)="borrador()"
      />

      <p-toast />
      <app-confirmar-salida #salida />
      <app-confirmar-liquidacion #confirmarLiq [resumen]="resumenConfirmacion" (confirmar)="confirmarLiquidacion()" (terminado)="handleHide()" />
    </div>
  `,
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
export class CajaPageComponent extends RegistrarComponent {}
