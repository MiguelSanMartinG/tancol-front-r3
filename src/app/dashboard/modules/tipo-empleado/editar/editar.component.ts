import { TarjetaDetalleComponent, SeccionDetalle, nombresEmpleados } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { TipoEmpleadoResponse } from '../services/dtos/tipo-empleado.response';
import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject, computed, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { MessageService } from 'primeng/api';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { NgTemplateOutlet } from '@angular/common';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';
import { TipoEmpleadoApiService } from '../services/tipo-empleado.api.service';
import { StatusBinaryReadOnlyComponent } from '@shared/components/status-binary-read-only/status-binary-read-only.component';

@Component({
  selector: 'app-editar',
  templateUrl: './editar.component.html',
  imports: [
    TarjetaDetalleComponent,
    FormDialogComponent,BotonCancelarComponent, 
      AppPrimengModule, 
      ReactiveFormsModule, 
      MessageErrorComponent,  
      NgTemplateOutlet,
      HeaderComponent,
      AppSharedModule,
      StatusBinaryReadOnlyComponent
    ],
  // styles: [':host{display:contents}'], // Makes component host as if it was not there, can offer less css headaches. Use @HostBinding class approach for easier overrides.
  // host: { class: 'contents' },
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta ver/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<TipoEmpleadoResponse | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    return [
      {
        titulo: 'Datos del tipo de empleado',
        icono: 'fa-solid fa-id-badge',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Alias', valor: r.alias },
        ],
      },
      {
        titulo: 'Empleados con este tipo',
        icono: 'fa-solid fa-users',
        campos: [{ etiqueta: 'Empleados', lista: nombresEmpleados(r.empleados), completo: true }],
      },
    ];
  });
    tipoEmpleadoApiService = inject(TipoEmpleadoApiService);
    fb = inject(FormBuilder);
    router = inject(Router);
    route = inject(ActivatedRoute);
    formulario = this.fb.group({
      nombre: ['', [Validators.required],[alreadyTaken(this.tipoEmpleadoApiService,'?nombre=')]],
      alias: ['', [Validators.required]],
      enabled:[false],
      id: ['', [Validators.required]],
    });
    messageService = inject(MessageService);
    
    constructor(){
      this.route.paramMap.subscribe(params => {
        const id = params.get('id');
        console.log('id',id);

        if (id) {
          this.cargarDatos(id);
        }

      })

    }

    cargarDatos(id:string){
      this.tipoEmpleadoApiService.getOne(id).subscribe((resp)=>{
        this.detalle.set(resp);
        console.log(resp);

        this.formulario.patchValue({
          nombre:resp.nombre,
          alias:resp.alias,
          enabled:resp.enabled,
          id:id
        })
        
      })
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
      const formValue = this.formulario.getRawValue();
      this.tipoEmpleadoApiService.update({
          nombre: this.formulario.getRawValue().nombre!,
          alias: this.formulario.getRawValue().alias!,
          enabled:this.formulario.getRawValue().enabled!
        },this.formulario.getRawValue()['id'] as string)
        .subscribe((resp) => {
          console.log(resp);
          // this.display = false;
          this.formulario.reset();
          this.messageService.clear();
          this.router.navigate(['../../'], { relativeTo: this.route });
          this.messageService.add({
            key: 'top-right',
            severity: 'success',
            summary: '¡Actualización exitosa!',
            detail: 'Se ha actualizado el tipo de empleado',
          });
        });
    }
    handleHide(){
      this.formulario.reset();
    }
}
