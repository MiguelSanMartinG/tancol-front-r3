import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';

/**
 * Botón de acción irreversible con cuenta regresiva (estilo «comprando…»): al presionarlo se llena durante
 * `segundos` y junto aparece «Cancelar» para detenerlo. Al terminar emite `confirmado`.
 * `validar` (opcional) se llama antes de iniciar; si regresa false no arranca la cuenta.
 */
@Component({
  selector: 'app-boton-cuenta',
  imports: [ButtonModule],
  template: `
    <div class="bc">
      @if (fase() === 'cuenta') {
        <p-button label="Cancelar" icon="fa-solid fa-xmark" severity="secondary" [outlined]="true" (onClick)="detener()" />
      }
      <button
        type="button"
        class="bc__boton"
        [class.is-peligro]="severidad() === 'danger'"
        [class.is-cuenta]="fase() === 'cuenta'"
        [class.is-enviando]="fase() === 'enviando' || cargando()"
        [style.--bc-duracion.s]="segundos()"
        [disabled]="fase() !== 'listo' || cargando()"
        [attr.aria-live]="fase() === 'listo' ? null : 'polite'"
        (click)="iniciar()"
      >
        <span class="bc__relleno" aria-hidden="true"></span>
        <span class="bc__texto">
          @if (fase() === 'cuenta') {
            <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> {{ textoCuenta() }} {{ restante() }} s…
          } @else if (fase() === 'enviando' || cargando()) {
            <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Procesando…
          } @else {
            @if (icono()) { <i [class]="icono()" aria-hidden="true"></i> } {{ label() }}
          }
        </span>
      </button>
    </div>
  `,
  styles: [`
    .bc { display: inline-flex; align-items: center; gap: 10px; }
    .bc__boton { position: relative; overflow: hidden; min-width: 13rem; height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: #00afe6; color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
    .bc__boton.is-peligro { background: #ef4444; }
    .bc__boton:hover:not(:disabled) { filter: brightness(.95); }
    .bc__boton:focus-visible { outline: 3px solid #0b2340; outline-offset: 2px; }
    .bc__boton:disabled { cursor: default; }
    .bc__boton.is-cuenta, .bc__boton.is-enviando { background: #8fd3ec; }
    .bc__boton.is-peligro.is-cuenta, .bc__boton.is-peligro.is-enviando { background: #fca5a5; }
    .bc__relleno { position: absolute; inset: 0; width: 0; background: #007aa1; }
    .is-peligro .bc__relleno { background: #b91c1c; }
    .bc__boton.is-cuenta .bc__relleno { animation: bc-llenar var(--bc-duracion, 4s) linear forwards; }
    .bc__boton.is-enviando .bc__relleno { width: 100%; }
    .bc__texto { position: relative; display: inline-flex; align-items: center; gap: 8px; }
    @keyframes bc-llenar { from { width: 0; } to { width: 100%; } }
    @media (prefers-reduced-motion: reduce) { .bc__boton.is-cuenta .bc__relleno { animation-duration: .01s; animation-delay: calc(var(--bc-duracion, 4s) - .01s); } }
  `],
})
export class BotonCuentaComponent {
  readonly label = input('Confirmar');
  readonly icono = input('');
  readonly textoCuenta = input('Confirmando en');
  readonly severidad = input<'primary' | 'danger'>('primary');
  readonly segundos = input(4);
  readonly cargando = input(false);
  readonly validar = input<(() => boolean) | null>(null);
  readonly confirmado = output<void>();

  protected readonly fase = signal<'listo' | 'cuenta' | 'enviando'>('listo');
  protected readonly restante = signal(4);
  private temporizador: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.limpiar());
  }

  protected iniciar(): void {
    if (this.fase() !== 'listo') return;
    const validar = this.validar();
    if (validar && !validar()) return;
    const total = this.segundos();
    this.fase.set('cuenta');
    this.restante.set(total);
    const inicio = Date.now();
    this.temporizador = setInterval(() => {
      const pasados = (Date.now() - inicio) / 1000;
      this.restante.set(Math.max(0, Math.ceil(total - pasados)));
      if (pasados >= total) {
        this.limpiar();
        this.fase.set('enviando');
        this.confirmado.emit();
      }
    }, 100);
  }

  protected detener(): void {
    this.limpiar();
    this.fase.set('listo');
  }

  /** El padre la llama al terminar (éxito o error) para dejar el botón listo otra vez. */
  reiniciar(): void {
    this.limpiar();
    this.fase.set('listo');
  }

  private limpiar(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }
}
