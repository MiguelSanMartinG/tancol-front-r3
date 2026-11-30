import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { MessageService } from 'primeng/api';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { NgTemplateOutlet } from '@angular/common';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';
import { EmpleadoApiService } from '../services/empleado.api.service';
import { FormComponent } from '../form/form.component';
import { EmpleadoDto } from '../services/dtos/empleado.create.dto';
import { datosLaboralesControles, datosLaboralesDesdeResponse, datosLaboralesRequest } from '../form/datos-laborales';
import {
  ajustarContactosEmergencia,
  ArchivosSubidos,
  datosRhControles,
  datosRhDesdeResponse,
  datosRhParaRequest,
  documentosPorSubir,
} from '../form/datos-rh';
import { ImagePickerComponent } from '@shared/components/image-picker/image-picker.component';
import { UploadFileApiService } from '@shared/services/upload-file.api.service';
import { environment } from '../../../../../environments/environment';
import { forkJoin, map, of } from 'rxjs';

@Component({
  selector: 'app-editar',
  templateUrl: './editar.component.html',
  imports: [FormPantallaComponent, ImagePickerComponent, BotonCancelarComponent, 
      AppPrimengModule, 
      ReactiveFormsModule, 
      MessageErrorComponent,  
      NgTemplateOutlet,
      HeaderComponent,
      AppSharedModule,
      FormComponent
    ],
  // styles: [':host{display:contents}'], // Makes component host as if it was not there, can offer less css headaches. Use @HostBinding class approach for easier overrides.
  // host: { class: 'contents' },
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta detalle/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
    empleadoApiService = inject(EmpleadoApiService);
  private readonly uploadFileApi = inject(UploadFileApiService);
  /** Foto nueva elegida (se sube al guardar). */
  foto: File | null = null;
  readonly imagenesUrl = `${environment.apiUrl}images/`;
    fb = inject(FormBuilder);
    router = inject(Router);
    route = inject(ActivatedRoute);
    formulario = this.fb.group({
      nombre: ['', [Validators.required]],
      primerApellido: ['', [Validators.required]],
    segundoApellido: ['', [Validators.required]],
    // Acceso al sistema opcional (Buzón 13): rol null = sin acceso.
    rol: [null as number | null],
    tipoEmpleado: ['', [Validators.required]],
      correo: ['', [Validators.required]],
      enabled:[false],
      telefono: ['', [Validators.required]],
      fechaNacimiento: ['', [Validators.required]],
      departamento: ['', [Validators.required]],
      pass:['',[]],
      confirmPassword:['',[]],
      id:[''],
      ...datosLaboralesControles(),
      ...datosRhControles(),
      idImagen: [''],
    },
    {
      validators: this.passwordsIgualesValidator,
    }
  );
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
      this.empleadoApiService.getOne(id).subscribe((resp)=>{
        console.log(resp);

        const datosRh = datosRhDesdeResponse(resp);
        // patchValue no agrega elementos a un FormArray: primero se crean los grupos de contactos.
        ajustarContactosEmergencia(this.formulario.get('contactosEmergencia') as Parameters<typeof ajustarContactosEmergencia>[0], datosRh.contactosEmergencia.length);

        this.formulario.patchValue({
          idImagen: resp.idImagen ?? '',
          nombre:resp.nombre,
          primerApellido:resp.apellidoPaterno,
          segundoApellido:resp.apellidoMaterno,
          rol: resp.role?.id,
          tipoEmpleado:resp.tipoEmpleado?.idTipoEmpleado,
          correo:resp.email,
          enabled:resp.enabled,
          telefono:resp.telefono,
          fechaNacimiento:new Date(),
          departamento:resp.departamento?.idDepartamento,
          pass:'',
          confirmPassword:'',
          id:id,
          ...datosLaboralesDesdeResponse(resp),
          ...datosRh,
        })
        // La vigencia depende del tipo de contratación: revalidar tras cargar ambos.
        this.formulario.get('fechaVigencia')?.updateValueAndValidity();
        this.formulario.get('fechaEgreso')?.updateValueAndValidity();
        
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
      // Primero se suben los archivos nuevos de documentos; si alguno falla, no se guarda.
      forkJoin({
          subidos: this.empleadoApiService.subirDocumentos(documentosPorSubir(formValue)),
          // La foto se sube a /upload (imágenes); si no cambió se conserva la guardada.
          foto: this.foto ? this.uploadFileApi.create(this.foto).pipe(map((r) => r.fileName)) : of(formValue.idImagen || null),
        }).subscribe({
        next: ({ subidos, foto }) => this.guardar({ ...formValue, idImagen: foto }, subidos),
        error: () => this.errorSubida(),
      });
    }

    private errorSubida() {
      this.messageService.add({
        key: 'top-right',
        severity: 'error',
        summary: 'Error al subir documentos',
        detail: 'No se pudo subir uno o más archivos. No se guardaron los cambios; intenta de nuevo.',
      });
    }

    private guardar(formValue: ReturnType<EditarComponent['formulario']['getRawValue']>, subidos: ArchivosSubidos) {
      let request:EmpleadoDto = {
        apellidoMaterno: formValue.segundoApellido,
        apellidoPaterno: formValue.primerApellido,
        correo: formValue.correo,
        enabled: formValue.enabled ?? true,
        fechaNacimiento: formValue.fechaNacimiento,
        idDepartamento: formValue.departamento,
        idRol: formValue.rol ?? null,
        idTipoEmpleado: formValue.tipoEmpleado,
        nombre: formValue.nombre,
        telefono: formValue.telefono,
        ...datosLaboralesRequest(formValue),
        // En el PUT van siempre contactos y documentos completos (reemplazan a los guardados).
        ...datosRhParaRequest(formValue, subidos),
        idImagen: formValue.idImagen || null,
      };

      if (formValue.pass) {
        request.password = formValue.pass;
      }

      console.log(request)
      this.empleadoApiService.update(request,formValue.id).subscribe((resp) => {
// Si el usuario editó su propia foto, el encabezado la muestra sin volver a iniciar sesión.
const sesion = JSON.parse(localStorage.getItem('userInfo') ?? 'null');
if (sesion?.idEmpleado && sesion.idEmpleado === formValue.id) {
  localStorage.setItem('userInfo', JSON.stringify({ ...sesion, idImagen: request.idImagen ?? null }));
}
// this.display = false;
this.formulario.reset();
this.messageService.clear();
this.router.navigate(['../../'], { relativeTo: this.route });
this.messageService.add({
  key: 'top-right',
  severity: 'success',
  summary: '¡Actualización exitosa!',
  detail: 'Se ha actualizado el empleado',
});
      });

      // this.empleadoApiService.update({
      //     nombre: this.formulario.getRawValue().nombre!,
      //     alias: ''
      //   },this.formulario.getRawValue()['id'] as string)
      //   .subscribe((resp) => {
      //     console.log(resp);
      //     // this.display = false;
      //     this.formulario.reset();
      //     this.messageService.clear();
      //     this.router.navigate(['../../'], { relativeTo: this.route });
      //     this.messageService.add({
      //       key: 'top-right',
      //       severity: 'success',
      //       summary: '¡Actualización exitosa!',
      //       detail: 'Se ha actualizado el tipo de cliente',
      //     });
      //   });
    }
    handleHide(){
      this.formulario.reset();
    }

      passwordsIgualesValidator(form: FormGroup): ValidationErrors | null {
        const password = form.get('pass')?.value;
        const confirmPassword = form.get('confirmPassword')?.value;
      
        // Las contraseñas son opcionales; si se escribe alguna, deben coincidir.
    if (!password && !confirmPassword) return null;
    return password === confirmPassword ? null : { passwordMismatch: true };
      }
}
