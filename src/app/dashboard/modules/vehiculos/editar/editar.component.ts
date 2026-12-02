import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, computed, inject, signal, ViewChild } from '@angular/core';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { VehiculosResponse } from '../services/vehiculos.response';
import { environment } from '../../../../../environments/environment';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { MessageService } from 'primeng/api';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { NgTemplateOutlet } from '@angular/common';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';
import { FormComponent } from '../form/form.component';
import { VehiculosApiService } from '../services/vehiculos-api.service';
import { VehiculosDTO } from '../services/vehiculos.dto';
import { UploadFileApiService } from '@shared/services/upload-file.api.service';

@Component({
  selector: 'app-editar',
  templateUrl: './editar.component.html',
  imports: [FormPantallaComponent, BotonCancelarComponent, 
      AppPrimengModule, 
      ReactiveFormsModule, 
      MessageErrorComponent,  
      NgTemplateOutlet,
      HeaderComponent,
      AppSharedModule,
      FormComponent,
      TarjetaDetalleComponent
    ],
  // styles: [':host{display:contents}'], // Makes component host as if it was not there, can offer less css headaches. Use @HostBinding class approach for easier overrides.
  // host: { class: 'contents' },
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta detalle/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
    vehiculosApiServie = inject(VehiculosApiService);
      uploadFileApi = inject(UploadFileApiService)
    
    fb = inject(FormBuilder);
    router = inject(Router);
    route = inject(ActivatedRoute);
    @ViewChild('form') form!:FormComponent

    formulario = this.fb.group({
    nombre: ['', [Validators.required],[alreadyTaken(this.vehiculosApiServie,'?nombre=')]],
    placas: ['', [Validators.required],[]],
    status: ['DISPONIBLE', [Validators.required]],
    capacidadMaxima: ['', [Validators.required,Validators.min(1)]],
    vigencia: [new Date(), [Validators.required]],
    descripcion: ['', [Validators.required]],
    documentoPoliza: [''],
    numeroPoliza:['',[Validators.required]],
    unidadMedida:['',[Validators.required]],
    id:['',[Validators.required]],
    });

    messageService = inject(MessageService);

  readonly documentosUrl = `${environment.apiUrl}documents/`;
  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<VehiculosResponse | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    const estados: Record<string, string> = { DISPONIBLE: 'Disponible', EN_TALLER: 'En taller', FUERA_DE_SERVICIO: 'Fuera de servicio' };
    const unidad = r.unidadMedida?.alias || r.unidadMedida?.nombre || '';
    return [
      {
        titulo: 'Datos del vehículo',
        icono: 'fa-solid fa-truck',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Placas', valor: r.placas },
          { etiqueta: 'Estatus', valor: r.status ? estados[r.status] ?? r.status : null },
          { etiqueta: 'Capacidad máxima', valor: r.capacidadMaxima != null ? `${Number(r.capacidadMaxima).toLocaleString('es-MX')} ${unidad}`.trim() : null },
          { etiqueta: 'Unidad de medida', valor: r.unidadMedida?.nombre },
          { etiqueta: 'Descripción', valor: r.descripcion, completo: true },
        ],
      },
      {
        titulo: 'Póliza de seguro',
        icono: 'fa-solid fa-file-shield',
        campos: [
          { etiqueta: 'Número de póliza', valor: r.numeroPoliza },
          { etiqueta: 'Vigencia', valor: vigenciaTexto(r.vigenciaPoliza) },
          { etiqueta: 'Documento de póliza', valor: r.documentoPoliza ? 'Cargado (PDF)' : 'Sin documento' },
        ],
      },
    ];
  });
    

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
      this.vehiculosApiServie.getOne(id).subscribe((resp)=>{
        console.log(resp);
        this.detalle.set(resp);

        this.formulario.patchValue({
          nombre:resp.nombre,
          placas:resp.placas,
          status:(resp.status)?resp.status:'DISPONIBLE',
          capacidadMaxima:(resp.capacidadMaxima)?resp.capacidadMaxima.toString():'0',
          vigencia:new Date(resp.vigenciaPoliza),
          descripcion:resp.descripcion,
          numeroPoliza:resp.numeroPoliza,
          unidadMedida:resp.unidadMedida.idUnidadDeMedida,
          id:id
        })

        // En «Ver detalle» no se pinta el formulario.
        if (this.form) this.form.archivoNombre = resp.documentoPoliza
        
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
      console.log(formValue);

          if (formValue.documentoPoliza) {
      this.uploadFileApi.create(formValue.documentoPoliza).subscribe({
        next:(resp)=>{
          console.log(resp);
          this.save(resp.fileName)
        }
      });
    }else{
      this.save(this.form.archivoNombre)
    }

      // let request:VehiculosDTO = {
      //   capacidadMaxima:parseFloat(formValue.capacidadMaxima!),
      //   nombre: formValue.nombre!,
      //   placas: formValue.placas!,
      //   status: 'DISPONIBLE',
      //   vigencia: new Date(formValue.vigencia!).toISOString()      }


//       this.vehiculosApiServie.update(request,formValue.id!).subscribe((resp) => {
// // this.display = false;
// this.formulario.reset();
// this.messageService.clear();
// this.router.navigate(['../../'], { relativeTo: this.route });
// this.messageService.add({
//   key: 'top-right',
//   severity: 'success',
//   summary: '¡Actualización exitosa!',
//   detail: 'Se ha actualizado el empleado',
// });
//       });
    }
  save(polizaFile:string|null = null){
        const formValue = this.formulario.getRawValue();

        let request:VehiculosDTO = {
      capacidadMaxima:parseFloat(formValue.capacidadMaxima!),
      descripcion:formValue.descripcion!,
      documentoPoliza:polizaFile,
      nombre: formValue.nombre!,
      numeroPoliza:formValue.numeroPoliza!,
      placas: formValue.placas!,
      statusVehiculo: formValue.status!,
      unidadMedida:formValue.unidadMedida!,
      vigenciaPoliza: <any> formValue.vigencia!,

    }

    this.vehiculosApiServie.update(request,formValue.id!)
      .subscribe((resp) => {
        console.log(resp);
        // this.display = false;
        this.formulario.reset();
        this.messageService.clear();
        this.router.navigate(['../../'], { relativeTo: this.route });
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Registro exitoso!',
          detail: 'Se ha actualizado el Vehiculo',
        });
      });
  }



    handleHide(){
      this.formulario.reset();
    }

      passwordsIgualesValidator(form: FormGroup): ValidationErrors | null {
        const password = form.get('pass')?.value;
        const confirmPassword = form.get('confirmPassword')?.value;
      
        return password === confirmPassword ? null : { passwordMismatch: true };
      }
}

/** Fecha (sin hora) en es-MX; marca si ya venció. */
function vigenciaTexto(valor?: string | null): string | null {
  if (!valor) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  const fecha = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const hoy = new Date();
  const vencida = fecha.getTime() < new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  const texto = fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  return vencida ? `${texto} (vencida)` : texto;
}
