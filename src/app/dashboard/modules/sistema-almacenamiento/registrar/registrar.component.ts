import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { NgTemplateOutlet } from '@angular/common';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ActivatedRoute, Router } from '@angular/router';
import { AppSharedModule } from '@shared/app-shared.module';
import { SistemaAlmacenamientoApiService } from '../services/sistema-almacenamiento.api.service';
import { DepartamentoApiService } from '../../departamento/services/departamento.api.service';

@Component({
  selector: 'app-registrar',
  imports: [
    FormDialogComponent,BotonCancelarComponent, 
    AppPrimengModule,
    ReactiveFormsModule,
    MessageErrorComponent,
    NgTemplateOutlet,
    HeaderComponent,
    AppSharedModule,
  ],
  templateUrl: './registrar.component.html',
  styleUrl: './registrar.component.scss',
})
export class RegistrarComponent {
  sistemaAlmacenamientoApiService = inject(SistemaAlmacenamientoApiService);
  /** Departamentos para el selector. */
  departamentos: { label: string; value: string }[] = [];

  constructor() {
    inject(DepartamentoApiService).getAll().subscribe((lista) => {
      this.departamentos = lista.map((d) => ({ label: d.nombre, value: d.idDepartamento }));
    });
  }

  fb = inject(FormBuilder);
  router = inject(Router);
  route = inject(ActivatedRoute);

  formulario = this.fb.group({
    nombre: ['', [Validators.required], [alreadyTaken(this.sistemaAlmacenamientoApiService, '?nombre=')]],
    alias: ['', [Validators.required]],
    capacidad: [<number | null>null, [Validators.min(0)]],
    idDepartamento: [<string | null>null],
  });
  messageService = inject(MessageService);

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
      .create({
        nombre: this.formulario.getRawValue().nombre!,
        alias: this.formulario.getRawValue().alias!,
        capacidad: this.formulario.getRawValue().capacidad ?? null,
        idDepartamento: this.formulario.getRawValue().idDepartamento ?? null,
      })
      .subscribe(() => {
        this.formulario.reset();
        this.messageService.clear();
        this.router.navigate(['../'], { relativeTo: this.route });
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Registro exitoso!',
          detail: 'Se ha registrado el sistema de almacenamiento',
        });
      });
  }
  handleHide() {
    this.formulario.reset();
  }
}
