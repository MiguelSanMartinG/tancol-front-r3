import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, computed, inject, signal } from '@angular/core';
import { TarjetaDetalleComponent, SeccionDetalle, CampoDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { telefonoLegible } from '@shared/directive/telefono.directive';
import { EmpleadoResponseDto, getEmpleadoNombreCompleto } from '../services/dtos/empleado.response';
import { etiquetaTipoContratacion, requiereVigencia } from '../services/dtos/empleado.create.dto';
import { DOCUMENTOS, ESTADOS_CIVILES, NACIONALIDADES, NIVELES_ESTUDIOS, SEXOS } from '../form/datos-rh';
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
import { datosLaboralesControles, datosLaboralesDesdeResponse, datosLaboralesRequest, parsearFechaApi } from '../form/datos-laborales';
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
      FormComponent,
      TarjetaDetalleComponent
    ],
  styles: [`
    .detalle-foto { display: block; width: 100%; max-height: 320px; margin: 0; object-fit: contain; border: 1px solid var(--tcl-e3eaf2, #e3eaf2); border-radius: 12px; background: var(--tcb-f8fafc, #f8fafc); }
    .detalle-foto--vacia { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 160px; border-style: dashed; color: var(--tct-94a3b8, #94a3b8); }
  `],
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

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<EmpleadoResponseDto | null>(null);
  readonly nombreCompleto = computed(() => getEmpleadoNombreCompleto(this.detalle()));
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    const etiqueta = (lista: { value: string; label: string }[], valor?: string | null) =>
      valor ? lista.find((o) => o.value === valor)?.label ?? valor : null;
    const d = r.domicilio ?? {};
    const contactos = r.contactosEmergencia ?? [];
    const documentos = r.documentos ?? [];
    const cargados = DOCUMENTOS.map((config) => ({ config, doc: documentos.find((x) => x.tipo === config.tipo && x.archivo) }));

    const camposDocumentos: CampoDetalle[] = cargados
      .filter((x) => !!x.doc)
      .map(({ config, doc }) => {
        const partes = [
          doc!.mes ? `Mes ${mesTexto(doc!.mes)}` : '',
          doc!.fecha ? `${config.etiquetaFecha ?? 'Emisión'} ${fechaSolo(doc!.fecha)}` : '',
          doc!.fechaVigencia ? `Vigencia ${vigenciaTexto(doc!.fechaVigencia)}` : 'Sin vigencia',
          doc!.nivelEstudios ? etiqueta(NIVELES_ESTUDIOS, doc!.nivelEstudios) ?? '' : '',
          doc!.banco ?? '',
          doc!.clabe ? `CLABE ${doc!.clabe}` : '',
        ].filter(Boolean);
        return { etiqueta: config.label, valor: partes.join(' · '), completo: true };
      });
    camposDocumentos.push({ etiqueta: 'Sin cargar', lista: cargados.filter((x) => !x.doc).map((x) => x.config.label) });

    return [
      {
        titulo: 'Datos generales',
        icono: 'fa-solid fa-user',
        campos: [
          { etiqueta: 'Nombre(s)', valor: r.nombre },
          { etiqueta: 'Primer apellido', valor: r.apellidoPaterno },
          { etiqueta: 'Segundo apellido', valor: r.apellidoMaterno },
          { etiqueta: 'Fecha de nacimiento', valor: fechaSolo(r.fechaNacimiento) },
          { etiqueta: 'Nacionalidad', valor: etiqueta(NACIONALIDADES, r.nacionalidad) },
          { etiqueta: 'Sexo', valor: etiqueta(SEXOS, r.sexo) },
          { etiqueta: 'Estado civil', valor: etiqueta(ESTADOS_CIVILES, r.estadoCivil) },
          { etiqueta: 'Tipo de sangre', valor: r.tipoSangre },
        ],
      },
      {
        titulo: 'Contacto',
        icono: 'fa-solid fa-address-book',
        campos: [
          { etiqueta: 'Correo', valor: r.email },
          { etiqueta: 'Teléfono', valor: telefonoLegible(r.telefono) },
        ],
      },
      {
        titulo: 'Datos laborales',
        icono: 'fa-solid fa-briefcase',
        campos: [
          { etiqueta: 'Tipo de empleado', valor: r.tipoEmpleado?.nombre },
          { etiqueta: 'Departamento', valor: r.departamento?.nombre },
          { etiqueta: 'Tipo de contratación', valor: etiquetaTipoContratacion(r.tipoContratacion) || null },
          { etiqueta: 'Vigencia del contrato', valor: requiereVigencia(r.tipoContratacion) ? vigenciaTexto(r.fechaVigencia) : null },
          { etiqueta: 'Fecha de ingreso', valor: fechaSolo(r.fechaIngreso) },
          { etiqueta: 'Fecha de egreso', valor: fechaSolo(r.fechaEgreso) },
          { etiqueta: 'NSS', valor: r.nss },
          { etiqueta: 'RFC', valor: r.rfc },
          { etiqueta: 'CURP', valor: r.curp },
          { etiqueta: 'Observaciones', valor: r.observaciones, completo: true },
        ],
      },
      {
        titulo: 'Acceso al sistema',
        icono: 'fa-solid fa-lock',
        campos: [{ etiqueta: 'Rol', valor: r.role?.name ?? 'Sin acceso al sistema' }],
      },
      {
        titulo: 'Domicilio',
        icono: 'fa-solid fa-house',
        campos: [
          { etiqueta: 'Código postal', valor: d.codigoPostal },
          { etiqueta: 'Tipo de vialidad', valor: d.tipoVialidad },
          { etiqueta: 'Nombre de vialidad', valor: d.nombreVialidad },
          { etiqueta: 'Número exterior', valor: d.numeroExterior },
          { etiqueta: 'Número interior', valor: d.numeroInterior },
          { etiqueta: 'Colonia', valor: d.colonia },
          { etiqueta: 'Localidad', valor: d.localidad },
          { etiqueta: 'Municipio o demarcación', valor: d.municipio },
          { etiqueta: 'Entidad federativa', valor: d.entidadFederativa },
          { etiqueta: 'Entre calle 1', valor: d.calle1 },
          { etiqueta: 'Entre calle 2', valor: d.calle2 },
        ],
      },
      {
        titulo: 'Contactos de emergencia',
        icono: 'fa-solid fa-phone',
        campos: contactos.length
          ? contactos.map((c, i) => ({
              etiqueta: `Contacto ${i + 1}`,
              valor: [
                c.nombre,
                c.parentesco ? `(${c.parentesco})` : '',
                c.telefono ? telefonoLegible(c.telefono) : '',
                c.correo ?? '',
              ].filter(Boolean).join(' · '),
              completo: true,
            }))
          : [{ etiqueta: 'Contactos', valor: 'Sin contactos registrados', completo: true }],
      },
      { titulo: 'Documentos', icono: 'fa-solid fa-folder-open', campos: camposDocumentos },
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
      this.empleadoApiService.getOne(id).subscribe((resp)=>{
        console.log(resp);
        this.detalle.set(resp);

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
          fechaNacimiento: parsearFechaApi(resp.fechaNacimiento),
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

function aFecha(valor?: string | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

/** 'yyyy-MM-dd' -> «12 nov 2026». */
function fechaSolo(valor?: string | null): string | null {
  return aFecha(valor)?.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) ?? null;
}

/** 'yyyy-MM' -> «noviembre 2026». */
function mesTexto(valor: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(valor);
  return m ? new Date(+m[1], +m[2] - 1, 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) : valor;
}

/** Fecha de vigencia marcando si ya venció o vence en 30 días o menos. */
function vigenciaTexto(valor?: string | null): string | null {
  const fecha = aFecha(valor);
  if (!fecha) return null;
  const hoy = new Date();
  const dias = Math.round((fecha.getTime() - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime()) / 86_400_000);
  const texto = fechaSolo(valor)!;
  if (dias < 0) return `${texto} (VENCIDO)`;
  if (dias <= 30) return `${texto} (por vencer)`;
  return texto;
}
