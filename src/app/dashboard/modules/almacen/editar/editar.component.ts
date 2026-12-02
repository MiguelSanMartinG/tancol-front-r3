import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { EmpleadoApiService } from '../../empleados/services/empleado.api.service';
import { getEmpleadoNombreCompleto } from '../../empleados/services/dtos/empleado.response';
import { Component, computed, effect, EventEmitter, inject, Output, signal, untracked } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { AlmacenApiService } from '../services/almacen.api.service';
import { NgTemplateOutlet } from '@angular/common';
import { AlmacenResponseDto } from '../services/dtos/almacen.response.dto';
import { StatusBinaryReadOnlyComponent } from '../../../../shared/components/status-binary-read-only/status-binary-read-only.component';
import { alreadyTakenUpdate } from '@core/common/already-taken.validator';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';

@Component({
  selector: 'app-editar',
  imports: [FormDialogComponent, RequiredMarkerDirective, 
    AppPrimengModule,
    ReactiveFormsModule,
    MessageErrorComponent,
    NgTemplateOutlet,
    StatusBinaryReadOnlyComponent,
    TarjetaDetalleComponent,
  ],
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss',
})
export class EditarComponent {
  /** Abierto desde «Ver detalle»: solo consulta. */
  readonly soloLectura = signal(false);
  @Output() saved = new EventEmitter<void>();
  display = false;
  almacenApiService = inject(AlmacenApiService);
  itemDto = signal<AlmacenResponseDto | null>(null);
  fb = inject(FormBuilder);
  formulario = this.fb.group({
    nombre: [
      '',
      [Validators.required],
      [
        alreadyTakenUpdate(
          this.almacenApiService,
          'nombre',
          this.itemDto,
          '?nombre='
        ),
      ],
    ],
    status: [false, Validators.required],
    idResponsable: [null as string | null],
  });
  private readonly empleadoApi = inject(EmpleadoApiService);
  /** Empleados activos, más el responsable actual aunque ya no lo esté. */
  readonly responsables = computed(() => {
    const actual = this.itemDto()?.idResponsable;
    return this.empleadoApi.listAll()
      .filter((e) => e.enabled || e.idEmpleado === actual)
      .map((e) => ({ label: getEmpleadoNombreCompleto(e), value: e.idEmpleado }));
  });
  messageService = inject(MessageService);
  /** Datos de la tarjeta de «Ver detalle». */
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.itemDto();
    if (!r) return [];
    return [
      {
        titulo: 'Datos del almacén',
        icono: 'fa-solid fa-warehouse',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Responsable', valor: r.responsableNombre || 'Sin responsable' },
        ],
      },
    ];
  });
  constructor() {
    effect(() => {
      if (this.itemDto() !== null) {
        untracked(() => {
          this.formulario.patchValue({
            nombre: this.itemDto()!.nombre,
            status: this.itemDto()!.status,
            idResponsable: this.itemDto()!.idResponsable ?? null,
          });
        });
      }
    });
  }
  submit() {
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

    this.almacenApiService
      .update(
        {
          nombre: this.formulario.getRawValue().nombre!,
          status: this.formulario.getRawValue().status!,
          idResponsable: this.formulario.getRawValue().idResponsable,
        },
        this.itemDto()!.id
      )
      .subscribe((resp) => {
        this.display = false;
        this.saved.emit();
        this.formulario.reset();
        this.messageService.clear();
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Actualización exitosa!',
          detail: 'Se ha actualizado el almacén',
        });
      });
  }
  handleHide() {
    this.formulario.reset();
  }
}
