import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { TipoProveedorResponseDto } from '../services/dtos/tipo-proveedor.response.dto';
import { FormDialogComponent } from '@shared/components/form-dialog/form-dialog.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject, computed, signal } from '@angular/core';
import { TipoProveedorApiService } from '../services/tipo-proveedor.api.service';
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
    TarjetaDetalleComponent,
    FormDialogComponent,BotonCancelarComponent, 
      AppPrimengModule, 
      ReactiveFormsModule, 
      MessageErrorComponent,  
      NgTemplateOutlet,
      HeaderComponent,
      AppSharedModule
    ],
  // styles: [':host{display:contents}'], // Makes component host as if it was not there, can offer less css headaches. Use @HostBinding class approach for easier overrides.
  // host: { class: 'contents' },
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta ver/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<TipoProveedorResponseDto | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    return [
      {
        titulo: 'Datos del tipo de proveedor',
        icono: 'fa-solid fa-truck-field',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Alias', valor: r.alias },
        ],
      },
      {
        titulo: 'Proveedores',
        icono: 'fa-solid fa-handshake',
        campos: [
          {
            etiqueta: 'Proveedores de este tipo',
            lista: (r.proveedores ?? []).map((p) => p.razonSocial || p.alias).filter((n): n is string => !!n),
          },
        ],
      },
    ];
  });
    tipoProveedorApiService = inject(TipoProveedorApiService);
    fb = inject(FormBuilder);
    router = inject(Router);
    route = inject(ActivatedRoute);
    formulario = this.fb.group({
      nombre: ['', [Validators.required],[alreadyTaken(this.tipoProveedorApiService,'?nombre=')]],
      alias: ['', [Validators.required]],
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
      this.tipoProveedorApiService.getOne(id).subscribe((resp)=>{
        this.detalle.set(resp);
        console.log(resp);

        this.formulario.patchValue({
          nombre:resp.nombre,
          alias:resp.alias,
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
      this.tipoProveedorApiService.update({
          nombre: this.formulario.getRawValue().nombre!,
          alias: this.formulario.getRawValue().alias!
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
            detail: 'Se ha actualizado el tipo de proveedor',
          });
        });
    }
    handleHide(){
      this.formulario.reset();
    }
}
