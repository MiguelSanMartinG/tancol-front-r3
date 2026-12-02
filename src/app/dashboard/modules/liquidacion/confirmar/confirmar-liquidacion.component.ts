import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MiniaturaComponent } from '@shared/components/miniatura/miniatura.component';

/** Datos que se muestran antes de liquidar. Los arma el formulario de la liquidación. */
export interface ResumenLiquidacion {
  ruta: string;
  fecha: string;
  bloqueNota: string;
  chofer: string;
  ayudantes: string[];
  /** Personal con foto (idImagen) para mostrarlo en el resumen. */
  personal?: { rol: 'Chofer' | 'Ayudante'; nombre: string; idImagen: string | null }[];
  partidas: number;
  canceladas: number;
  totalGeneral: number;
  descuentos: number;
  totalLiquidar: number;
  porFormaPago: { label: string; total: number; cantidad: number }[];
  porConcepto?: { label: string; total: number; cantidad: number }[];
  porProducto?: { nombre: string; cantidad: number; total: number }[];
  /** Venta de todas las formas de pago. */
  totalVenta?: number;
  partidasDetalle?: {
    folio: number | null; producto: string; cantidad: number; precio: number; cliente: string;
    formaPago: string; concepto: string; importe: number; cancelada: boolean;
  }[];
  /** Avisos que no impiden liquidar, pero conviene revisar. */
  alertas: string[];
}

type Fase = 'resumen' | 'cuenta' | 'enviando' | 'exito';

/** Segundos que el usuario tiene para cancelar después de presionar «Liquidar». */
export const SEGUNDOS_PARA_CANCELAR = 4;

/**
 * Confirmación final de la liquidación.
 * 1. Muestra el resumen y los avisos.
 * 2. Al presionar «Liquidar», el botón se llena durante 4 segundos; mientras tanto se puede cancelar.
 * 3. Al terminar emite `confirmar`; el padre guarda y llama a `exito()` o `fallo()`.
 * 4. En éxito muestra la animación y, al terminarla, emite `terminado` para que el padre navegue.
 */
@Component({
  selector: 'app-confirmar-liquidacion',
  imports: [DialogModule, ButtonModule, CurrencyPipe, MiniaturaComponent],
  templateUrl: './confirmar-liquidacion.component.html',
  styleUrl: './confirmar-liquidacion.component.scss',
})
export class ConfirmarLiquidacionComponent {
  readonly resumen = input<ResumenLiquidacion | null>(null);
  readonly confirmar = output<void>();
  readonly terminado = output<void>();

  protected readonly visible = signal(false);
  protected readonly fase = signal<Fase>('resumen');
  protected readonly restante = signal(SEGUNDOS_PARA_CANCELAR);
  protected readonly error = signal('');
  protected readonly segundos = SEGUNDOS_PARA_CANCELAR;

  private temporizador: ReturnType<typeof setInterval> | null = null;
  private salida: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.limpiarTiempos());
  }

  abrir(): void {
    this.limpiarTiempos();
    this.error.set('');
    this.fase.set('resumen');
    this.visible.set(true);
  }

  /** Inicia la cuenta de 4 s dentro del botón. */
  protected liquidar(): void {
    if (this.fase() !== 'resumen') return;
    this.error.set('');
    this.fase.set('cuenta');
    this.restante.set(this.segundos);
    const inicio = Date.now();
    this.temporizador = setInterval(() => {
      const pasados = (Date.now() - inicio) / 1000;
      this.restante.set(Math.max(0, Math.ceil(this.segundos - pasados)));
      if (pasados >= this.segundos) {
        this.limpiarTiempos();
        this.fase.set('enviando');
        this.confirmar.emit();
      }
    }, 100);
  }

  /** Detiene la cuenta y regresa al resumen (la liquidación no se guarda). */
  protected cancelarCuenta(): void {
    this.limpiarTiempos();
    this.fase.set('resumen');
  }

  protected regresar(): void {
    if (this.fase() === 'enviando' || this.fase() === 'exito') return;
    this.limpiarTiempos();
    this.visible.set(false);
  }

  /** El padre la llama cuando el back confirmó la liquidación. */
  exito(): void {
    this.fase.set('exito');
    this.salida = setTimeout(() => {
      this.visible.set(false);
      this.terminado.emit();
    }, 2600);
  }

  /** El padre la llama si no se pudo guardar: regresa al resumen con el mensaje. */
  fallo(mensaje = 'No se pudo guardar la liquidación. Intenta de nuevo.'): void {
    this.error.set(mensaje);
    this.fase.set('resumen');
  }

  private limpiarTiempos(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    if (this.salida) clearTimeout(this.salida);
    this.temporizador = null;
    this.salida = null;
  }
}
