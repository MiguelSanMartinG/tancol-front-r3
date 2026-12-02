import { animate, style, transition, trigger } from '@angular/animations';
import { Component, inject } from '@angular/core';
import { ConexionService } from '@app/core/conexion/conexion.service';

/**
 * Aviso flotante abajo al centro: «Sin conexión con el servidor · Reintentando…» mientras el back no responde
 * y «Conexión restaurada» unos segundos cuando vuelve.
 */
@Component({
  selector: 'app-estado-conexion',
  templateUrl: './estado-conexion.component.html',
  styleUrl: './estado-conexion.component.scss',
  animations: [
    trigger('aviso', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translate(-50%, 12px)' }),
        animate('180ms ease-out', style({ opacity: 1, transform: 'translate(-50%, 0)' })),
      ]),
      transition(':leave', [animate('200ms ease-in', style({ opacity: 0, transform: 'translate(-50%, 12px)' }))]),
    ]),
  ],
})
export class EstadoConexionComponent {
  readonly conexion = inject(ConexionService);
}
