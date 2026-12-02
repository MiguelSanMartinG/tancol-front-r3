import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, viewChild } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { BotonCancelarComponent } from '../boton-cancelar/boton-cancelar.component';

/**
 * Formulario de catálogo de más de 4 campos a pantalla completa, con el diseño de
 * «Nuevo insumo» / «Producto Tancol»: encabezado con ícono, columna de imagen opcional,
 * detalle y pie con «* Campos obligatorios», Cancelar y Guardar.
 *
 * - `[conImagen]="true"` + contenido con el atributo `fp-imagen` arma la columna de la izquierda.
 * - Con `cancelarRuta` regresa a esa ruta (relativa al formulario); sin ella emite `cancelar`.
 */
@Component({
  selector: 'app-form-pantalla',
  imports: [ButtonModule, BotonCancelarComponent],
  templateUrl: './form-pantalla.component.html',
  styleUrl: './form-pantalla.component.scss',
})
export class FormPantallaComponent {
  readonly icono = input('fa-regular fa-file-lines');
  readonly titulo = input.required<string>();
  readonly subtitulo = input('');
  readonly conImagen = input(false);
  readonly tituloImagen = input('Imagen');
  readonly saveLabel = input('Guardar');
  readonly saveIcon = input('fa-solid fa-check');
  readonly saveDisabled = input(false);
  readonly saving = input(false);
  /** Hay datos capturados: cancelar pide confirmación. */
  readonly dirty = input(false);
  readonly cancelarRuta = input<any[] | null>(null);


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

  readonly guardar = output<void>();
  readonly cancelar = output<void>();

  private readonly botonCancelar = viewChild(BotonCancelarComponent);

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    // Se monta en <body> (como las ventanas de PrimeNG) para quedar encima del menú lateral:
    // dentro de la página quedaría atrapado en su capa. La página de atrás no se desplaza.
    afterNextRender(() => {
      document.body.appendChild(host);
      document.body.classList.add('tc-fp-abierto');
    });
    inject(DestroyRef).onDestroy(() => {
      document.body.classList.remove('tc-fp-abierto');
      host.remove();
    });
  }

  cerrar(): void {
    this.botonCancelar()?.cancelar();
  }
}
