import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { PermisoRolDto, RolResponseDto } from '../services/dtos/rol.response.dto';
import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject, computed, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';
import { RolApiService } from '../services/rol.api.service';
import { MessageService } from 'primeng/api';
import { alreadyTaken } from '@core/common/already-taken.validator';

@Component({
  selector: 'app-rol-editar',
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss',
  imports: [
    TarjetaDetalleComponent,
    FormDialogComponent,BotonCancelarComponent, 
    AppPrimengModule,
    ReactiveFormsModule,
    MessageErrorComponent,
    HeaderComponent,
    AppSharedModule,
  ],
})
export class EditarRolComponent {
  /** Abierto desde «Ver detalle» (ruta ver/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<RolResponseDto | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    // Buzón 17.5: GET rol/:id trae los permisos; ya no se consulta Profile?idRole=.
    const acciones = (p: PermisoRolDto) =>
      [p.ver && 'ver', p.crear && 'crear', p.editar && 'editar', p.eliminar && 'eliminar'].filter(Boolean).join(', ');
    const permisos = (r.permisos ?? [])
      .filter((p) => p.ver || p.crear || p.editar || p.eliminar)
      .map((p) => `${p.modulo || 'Módulo'} (${acciones(p)})`)
      .sort((a, b) => a.localeCompare(b, 'es'));
    return [
      {
        titulo: 'Datos del rol',
        icono: 'fa-solid fa-user-shield',
        campos: [{ etiqueta: 'Nombre del rol', valor: r.name }],
      },
      {
        titulo: 'Permisos',
        icono: 'fa-solid fa-key',
        campos: [{ etiqueta: 'Módulos con acceso', lista: permisos }],
      },
    ];
  });
  rolApiService = inject(RolApiService);
  fb = inject(FormBuilder);
  router = inject(Router);
  route = inject(ActivatedRoute);
  messageService = inject(MessageService);

  formulario = this.fb.group({
    roleName: ['', [Validators.required],[alreadyTaken(this.rolApiService,'?name=')]],
    id: [0, Validators.required],
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.cargarDatos(id);
      }
    });
  }

  cargarDatos(id: string) {
    this.rolApiService.getOne(id).subscribe((resp) => {
      this.detalle.set(resp);
      this.formulario.patchValue({
        roleName: resp.name,
        id: resp.id,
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

    this.rolApiService
      .update({ roleName: this.formulario.getRawValue().roleName! }, this.formulario.getRawValue().id!)
      .subscribe(() => {
        this.formulario.reset();
        this.messageService.clear();
        this.router.navigate(['../../'], { relativeTo: this.route });
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Actualización exitosa!',
          detail: 'Se ha actualizado el rol',
        });
      });
  }

  handleHide() {
    this.formulario.reset();
  }
}
