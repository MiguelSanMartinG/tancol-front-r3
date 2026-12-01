import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject } from '@angular/core';
import { SistemaAlmacenamientoApiService } from '../services/sistema-almacenamiento.api.service';
import { DepartamentoApiService } from '../../departamento/services/departamento.api.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { MessageService } from 'primeng/api';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { NgTemplateOutlet } from '@angular/common';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';

@Component({
  selector: 'app-editar',
  templateUrl: './editar.component.html',
  imports: [
    FormDialogComponent,BotonCancelarComponent, 
    AppPrimengModule,
    ReactiveFormsModule,
    MessageErrorComponent,
    NgTemplateOutlet,
    HeaderComponent,
    AppSharedModule,
  ],
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta ver/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
  sistemaAlmacenamientoApiService = inject(SistemaAlmacenamientoApiService);
  /** Departamentos para el selector. */
  departamentos: { label: string; value: string }[] = [];
  fb = inject(FormBuilder);
  router = inject(Router);
  route = inject(ActivatedRoute);
  formulario = this.fb.group({
    nombre: ['', [Validators.required], [alreadyTaken(this.sistemaAlmacenamientoApiService, '?nombre=')]],
    alias: ['', [Validators.required]],
    capacidad: [<number | null>null, [Validators.min(0)]],
    idDepartamento: [<string | null>null],
    id: ['', [Validators.required]],
  });
  messageService = inject(MessageService);

  constructor() {
    inject(DepartamentoApiService).getAll().subscribe((lista) => {
      this.departamentos = lista.map((d) => ({ label: d.nombre, value: d.idDepartamento }));
    });
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.cargarDatos(id);
      }
    });
  }

  cargarDatos(id: string) {
    this.sistemaAlmacenamientoApiService.getOne(id).subscribe((resp) => {
      this.formulario.patchValue({
        nombre: resp.nombre,
        alias: resp.alias,
        capacidad: resp.capacidad ?? null,
        idDepartamento: resp.departamento?.idDepartamento ?? null,
        id: id,
      });
    });
  }

  validarRegistros() {
    if (!this.formulario.valid) {
      this.formulario.markAllAsTouched();
      this.messageService.add({
        key: 'center',
        severity: 'warn',
        summary: '¡Precaución!',
        detail: 'Hay campos inválidos o faltan campos por llenar.',
      });
      return;
    }
    this.sistemaAlmacenamientoApiService
      .update(
        {
          nombre: this.formulario.getRawValue().nombre!,
          alias: this.formulario.getRawValue().alias!,
          // Se mandan siempre: la edición del back los reemplaza (sin ellos se borraban).
          capacidad: this.formulario.getRawValue().capacidad ?? null,
          idDepartamento: this.formulario.getRawValue().idDepartamento ?? null,
        },
        this.formulario.getRawValue()['id'] as string
      )
      .subscribe(() => {
        this.formulario.reset();
        this.messageService.clear();
        this.router.navigate(['../../'], { relativeTo: this.route });
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Actualización exitosa!',
          detail: 'Se ha actualizado el sistema de almacenamiento',
        });
      });
  }
  handleHide() {
    this.formulario.reset();
  }
}
