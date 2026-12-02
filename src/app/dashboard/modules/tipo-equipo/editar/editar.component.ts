import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { TipoEquipoResponse } from '../services/tipo-equipo.response';
import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject, computed, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { HeaderComponent } from '@shared/components/header/header.component';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { TipoEquipoApiService } from '../services/tipo-equipo.api.service';

@Component({
  selector: 'app-tipo-equipo-editar',
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss',
  imports: [
    TarjetaDetalleComponent,
    FormDialogComponent,BotonCancelarComponent, AppPrimengModule, ReactiveFormsModule, AppSharedModule, HeaderComponent, MessageErrorComponent],
})
export class TipoEquipoEditarComponent {
  /** Abierto desde «Ver detalle» (ruta ver/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<TipoEquipoResponse | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    return [
      {
        titulo: 'Datos del tipo de equipo',
        icono: 'fa-solid fa-toolbox',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Alias', valor: r.alias },
        ],
      },
    ];
  });
  api = inject(TipoEquipoApiService);
  fb = inject(FormBuilder);
  router = inject(Router);
  route = inject(ActivatedRoute);
  messageService = inject(MessageService);

  formulario = this.fb.group({
    id: ['', Validators.required],
    nombre: ['', Validators.required],
    alias: ['', Validators.required],
  });

  constructor() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (!id) return;
      this.api.getOne(id).subscribe(item => {
        this.detalle.set(item);
        this.formulario.patchValue(item);
      });
    });
  }

  guardar() {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { id, nombre, alias } = this.formulario.getRawValue();
    this.api.update({ nombre: nombre!, alias: alias! }, id!).subscribe(() => {
      this.messageService.add({ severity: 'success', summary: 'Actualización exitosa', detail: 'Se actualizó el tipo de equipo.' });
      this.router.navigate(['../../'], { relativeTo: this.route });
    });
  }
}
