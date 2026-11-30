import { TelefonoDirective } from '@shared/directive/telefono.directive';
import { CodigoPostalService } from '@core/services/codigo-postal.service';
import { CpHintComponent } from '@shared/components/cp-hint/cp-hint.component';
import { AutollenadoCodigoPostal, autollenarCodigoPostal } from '@shared/utils/codigo-postal.util';
import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, Input, OnInit, Signal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpContext } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { SKIP_LOADING } from '@core/auth.interceptor';
import { ActivatedRoute } from '@angular/router';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { requiereVigencia, TIPOS_CONTRATACION } from '../services/dtos/empleado.create.dto';
import { OBSERVACIONES_MAX } from './datos-laborales';
import {
  BANCOS,
  CampoDocumento,
  configDocumento,
  CONTACTOS_EMERGENCIA_MAX,
  contactoEmergenciaGrupo,
  ContactoEmergenciaGrupo,
  DOCUMENTO_ACCEPT,
  DOCUMENTO_ACCEPT_LABEL,
  DOCUMENTO_MAX_MB,
  documentoSinArchivo,
  documentoTieneArchivo,
  DocumentoConfig,
  DocumentoGrupo,
  DIAS_POR_VENCER,
  estadoVigencia,
  ESTADOS_CIVILES,
  NACIONALIDADES,
  NIVELES_ESTUDIOS,
  SEXOS,
  TIPOS_SANGRE,
} from './datos-rh';
import { FileDropComponent } from '@shared/components/file-drop/file-drop.component';
import { environment } from '../../../../../environments/environment';
import { SelectModel } from '@core/common/select.model';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { TipoEmpleadoApiService } from '../../tipo-empleado/services/tipo-empleado.api.service';
import { DepartamentoApiService } from '../../departamento/services/departamento.api.service';
import { RolApiService } from '../../rol/services/rol.api.service';

type TabEmpleado = 'general' | 'laboral' | 'acceso' | 'domicilio' | 'contactos' | 'documentos';

function tabInicial(valor: string | null): TabEmpleado {
  const tabs: TabEmpleado[] = ['general', 'laboral', 'acceso', 'domicilio', 'contactos', 'documentos'];
  return tabs.includes(valor as TabEmpleado) ? (valor as TabEmpleado) : 'general';
}

const CAMPOS_POR_TAB: Record<TabEmpleado, string[]> = {
  general: ['nombre', 'primerApellido', 'segundoApellido', 'fechaNacimiento', 'correo', 'telefono', 'nacionalidad', 'sexo', 'estadoCivil', 'tipoSangre'],
  laboral: ['tipoEmpleado', 'departamento', 'enabled', 'tipoContratacion', 'fechaVigencia', 'fechaIngreso', 'fechaEgreso', 'nss', 'rfc', 'curp', 'observaciones'],
  acceso: ['rol', 'pass', 'confirmPassword'],
  domicilio: ['domicilio'],
  contactos: ['contactosEmergencia'],
  documentos: ['documentos'],
};

@Component({
  selector: 'app-form',
  templateUrl: './form.component.html',
  styleUrl: './form.component.scss',
  imports: [TelefonoDirective, CpHintComponent, 
    MessageErrorComponent,
    ReactiveFormsModule,
    CommonModule,
    AppSharedModule,
    AppPrimengModule,
    FileDropComponent,
  ]
  // styles: [':host{display:contents}'], // Makes component host as if it was not there, can offer less css headaches. Use @HostBinding class approach for easier overrides.
  // host: { class: 'contents' },
})
export class FormComponent implements OnInit {
  /** Sugerencias a partir del código postal (catálogo SEPOMEX). */
  cpAuto: AutollenadoCodigoPostal | null = null;
  private readonly codigoPostalService = inject(CodigoPostalService);
  private readonly destroyCp = inject(DestroyRef);


  @Input() formulario!:FormGroup;
  tipoEmpleadoApiService = inject(TipoEmpleadoApiService)
  departamentoApiService = inject(DepartamentoApiService)
  rolApiService = inject(RolApiService)

  listaTipoEmpleadoSelecccionar: Signal<SelectModel[]> = computed(() => {
      if (this.tipoEmpleadoApiService.listAll().length > 0) {
        return this.tipoEmpleadoApiService.listAll().map((row) => ({
          label: row.nombre,
          value: row.idTipoEmpleado,
        }));
      } else {
        return [];
      }
    });

    listaDepartamentoSeleccionar: Signal<SelectModel[]> = computed(() => {
      if (this.departamentoApiService.listDepartamento().length > 0) {
        return this.departamentoApiService.listDepartamento().map((row) => ({
          label: row.nombre,
          value: row.idDepartamento,
        }));
      } else {
        return [];
      }
    });

    listaRolSeleccionar: Signal<SelectModel[]> = computed(() => {
      if (this.rolApiService.listAll().length > 0) {
        return this.rolApiService.listAll().map((row) => ({
          label: row.name,
          value: row.id,
        }));
      } else {
        return [];
      }
    });


    
    // ===================== Pestañas =====================
    /** Pestaña inicial: `?tab=documentos` (p. ej. desde la notificación de un documento vencido). */
    readonly tab = signal<TabEmpleado>(tabInicial(inject(ActivatedRoute).snapshot.queryParamMap.get('tab')));
    readonly tabs: { id: TabEmpleado; label: string; icono: string; contador?: () => number }[] = [
      { id: 'general', label: 'General', icono: 'pi pi-user' },
      { id: 'laboral', label: 'Laboral', icono: 'pi pi-briefcase' },
      { id: 'acceso', label: 'Acceso', icono: 'pi pi-lock' },
      { id: 'domicilio', label: 'Domicilio', icono: 'pi pi-home' },
      { id: 'contactos', label: 'Contactos de emergencia', icono: 'pi pi-phone', contador: () => this.contactos?.length ?? 0 },
      { id: 'documentos', label: 'Documentos', icono: 'pi pi-file', contador: () => this.documentos?.controls.filter((d) => this.tieneArchivo(d)).length ?? 0 },
    ];

    /** La pestaña tiene campos obligatorios vacíos o inválidos: se marca para que se sepa dónde falta. */
    tabIncompleta(id: TabEmpleado): boolean {
      const f = this.formulario;
      if (!f) return false;
      if (id === 'acceso' && f.hasError('passwordMismatch')) return true;
      return CAMPOS_POR_TAB[id].some((nombre) => !!f.get(nombre)?.invalid);
    }

    // Datos laborales
    private readonly destroyRef = inject(DestroyRef);
    readonly tiposContratacion = TIPOS_CONTRATACION;
    readonly observacionesMax = OBSERVACIONES_MAX;

    ngOnInit(): void {
      this.cpAuto = autollenarCodigoPostal(this.formulario.get('domicilio')!, { cp: 'codigoPostal', colonia: 'colonia', localidad: 'localidad', municipio: 'municipio', estado: 'entidadFederativa' }, this.codigoPostalService, this.destroyCp);
      this.tipoEmpleadoApiService.getAll().subscribe();
      this.departamentoApiService.getAll().subscribe();
      this.rolApiService.getAll().subscribe();
      this.vincularDatosLaborales();
      // En edición los documentos llegan después: se refresca el visor cuando cambian.
      this.documentos?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.actualizarVista());
      this.actualizarVista();
      this.destroyRef.onDestroy(() => {
        if (this.urlNuevo) URL.revokeObjectURL(this.urlNuevo.url);
        this.guardados.forEach((g) => URL.revokeObjectURL(g.url));
      });
    }

    /** Muestra la vigencia solo para Temporal / Practicante. */
    requiereVigencia(): boolean {
      return requiereVigencia(this.formulario?.get('tipoContratacion')?.value);
    }

    /** Convierte a mayúsculas (y sin espacios) NSS / RFC / CURP mientras se captura. */
    aMayusculas(nombre: 'nss' | 'rfc' | 'curp'): void {
      const control = this.formulario?.get(nombre);
      if (!control || typeof control.value !== 'string') return;
      const valor = control.value.toUpperCase().replace(/\s+/g, '');
      if (valor !== control.value) control.setValue(valor);
    }

    // ===================== Datos de RH =====================
    readonly nacionalidades = NACIONALIDADES;
    readonly sexos = SEXOS;
    readonly estadosCiviles = ESTADOS_CIVILES;
    readonly tiposSangre = TIPOS_SANGRE;
    readonly nivelesEstudios = NIVELES_ESTUDIOS;
    readonly bancos = BANCOS;
    readonly contactosMax = CONTACTOS_EMERGENCIA_MAX;
    readonly documentoAccept = DOCUMENTO_ACCEPT;
    readonly documentoAcceptLabel = DOCUMENTO_ACCEPT_LABEL;
    readonly documentoMaxMb = DOCUMENTO_MAX_MB;
    /** Base para ver/descargar un documento ya guardado (el file-drop lo descarga con la sesión). */
    private readonly urlArchivos = environment.apiUrl + 'empleados/documentos/archivo/';

    get contactos(): FormArray<ContactoEmergenciaGrupo> | null {
      return (this.formulario?.get('contactosEmergencia') as FormArray<ContactoEmergenciaGrupo>) ?? null;
    }

    get documentos(): FormArray<DocumentoGrupo> | null {
      return (this.formulario?.get('documentos') as FormArray<DocumentoGrupo>) ?? null;
    }

    agregarContacto(): void {
      const contactos = this.contactos;
      if (!contactos || contactos.length >= this.contactosMax) return;
      contactos.push(contactoEmergenciaGrupo());
      contactos.markAsDirty();
    }

    quitarContacto(indice: number): void {
      const contactos = this.contactos;
      if (!contactos) return;
      contactos.removeAt(indice);
      contactos.markAsDirty();
    }

    configDocumento(grupo: DocumentoGrupo): DocumentoConfig | undefined {
      return configDocumento(grupo.controls.tipo.value);
    }

    usaCampo(grupo: DocumentoGrupo, campo: CampoDocumento): boolean {
      return !!this.configDocumento(grupo)?.campos.includes(campo);
    }

    urlArchivo(grupo: DocumentoGrupo): string | null {
      const archivo = grupo.controls.archivo.value;
      return archivo ? this.urlArchivos + encodeURIComponent(archivo) : null;
    }

    /** Capturó datos sin adjuntar archivo: se avisa en la fila y ese documento no se envía. */
    sinArchivo(grupo: DocumentoGrupo): boolean {
      return documentoSinArchivo(grupo.getRawValue());
    }

    tieneArchivo(grupo: DocumentoGrupo): boolean {
      return documentoTieneArchivo(grupo.getRawValue());
    }

    alElegirArchivo(grupo: DocumentoGrupo, archivo: File | null): void {
      grupo.controls.archivoNuevo.setValue(archivo);
      grupo.markAsDirty();
      this.actualizarVista();
    }

    alQuitarArchivoGuardado(grupo: DocumentoGrupo): void {
      grupo.controls.archivo.setValue(null);
      grupo.markAsDirty();
      this.actualizarVista();
    }

    // ===================== Documentos: lista + visor =====================
    private readonly http = inject(HttpClient);
    private readonly sanitizer = inject(DomSanitizer);
    /** Documento elegido en la lista de la izquierda. */
    readonly docSel = signal(0);
    readonly errorArchivo = signal<string | null>(null);
    readonly vista = signal<{ url: string; segura: SafeResourceUrl; tipo: 'pdf' | 'img' | 'otro'; nombre: string } | null>(null);
    /** Archivos guardados ya descargados (nombre → URL local), para no volver a pedirlos. */
    private readonly guardados = new Map<string, { url: string; tipo: string }>();
    private urlNuevo: { file: File; url: string } | null = null;
    private turnoVista = 0;

    readonly diasPorVencer = DIAS_POR_VENCER;

    vigenciaDe(grupo: DocumentoGrupo): 'vencido' | 'porVencer' | 'vigente' | null {
      return estadoVigencia(grupo.getRawValue());
    }

    documentosVencidos(): number {
      return this.documentos?.controls.filter((d) => this.vigenciaDe(d) === 'vencido').length ?? 0;
    }

    iconoDocumento(grupo: DocumentoGrupo): string {
      const vigencia = this.vigenciaDe(grupo);
      if (vigencia === 'vencido') return 'pi pi-times-circle';
      if (vigencia === 'porVencer') return 'pi pi-clock';
      if (this.tieneArchivo(grupo)) return 'pi pi-check-circle';
      return this.sinArchivo(grupo) ? 'pi pi-exclamation-circle' : 'pi pi-circle';
    }

    estadoDocumento(grupo: DocumentoGrupo): string {
      const vigencia = this.vigenciaDe(grupo);
      if (vigencia === 'vencido') return 'Vencido';
      if (vigencia === 'porVencer') return 'Por vencer';
      if (this.tieneArchivo(grupo)) return 'Cargado';
      return this.sinArchivo(grupo) ? 'Falta archivo' : 'Sin archivo';
    }

    /** Al desmarcar «Tiene vigencia» se borra la fecha. */
    alCambiarVigencia(grupo: DocumentoGrupo): void {
      if (!grupo.controls.tieneVigencia.value) grupo.controls.fechaVigencia.setValue(null);
      grupo.updateValueAndValidity();
    }

    documentosCargados(): number {
      return this.documentos?.controls.filter((d) => this.tieneArchivo(d)).length ?? 0;
    }

    elegirDocumento(indice: number): void {
      this.docSel.set(indice);
      this.errorArchivo.set(null);
      this.actualizarVista();
    }

    /** Quita el archivo nuevo; si no hay, el guardado. */
    quitarArchivo(grupo: DocumentoGrupo): void {
      this.errorArchivo.set(null);
      if (grupo.controls.archivoNuevo.value) this.alElegirArchivo(grupo, null);
      else this.alQuitarArchivoGuardado(grupo);
    }

    alReemplazar(grupo: DocumentoGrupo, event: Event): void {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      const nombre = file.name.toLowerCase();
      const valido = /\.(pdf|png|jpe?g)$/.test(nombre) || ['application/pdf', 'image/png', 'image/jpeg'].includes(file.type);
      if (!valido) {
        this.errorArchivo.set(`Formato no permitido. Usa ${this.documentoAcceptLabel}.`);
        return;
      }
      if (file.size > this.documentoMaxMb * 1024 * 1024) {
        this.errorArchivo.set(`El archivo pesa más de ${this.documentoMaxMb} MB.`);
        return;
      }
      this.errorArchivo.set(null);
      this.alElegirArchivo(grupo, file);
    }

    /** Arma la vista previa del documento elegido: el archivo nuevo o, si no hay, el guardado. */
    actualizarVista(): void {
      const turno = ++this.turnoVista;
      const grupo = this.documentos?.at(this.docSel());
      const nuevo = grupo?.controls.archivoNuevo.value ?? null;
      const guardado = grupo?.controls.archivo.value ?? null;
      if (nuevo) {
        if (this.urlNuevo?.file !== nuevo) {
          if (this.urlNuevo) URL.revokeObjectURL(this.urlNuevo.url);
          this.urlNuevo = { file: nuevo, url: URL.createObjectURL(nuevo) };
        }
        this.ponerVista(this.urlNuevo.url, nuevo.type, nuevo.name);
        return;
      }
      if (!guardado) {
        this.vista.set(null);
        return;
      }
      const enCache = this.guardados.get(guardado);
      if (enCache) {
        this.ponerVista(enCache.url, enCache.tipo, guardado);
        return;
      }
      this.vista.set(null);
      const url = this.urlArchivos + encodeURIComponent(guardado);
      this.http.get(url, { responseType: 'blob', context: new HttpContext().set(SKIP_LOADING, true) }).subscribe({
        next: (blob) => {
          const local = { url: URL.createObjectURL(blob), tipo: blob.type };
          this.guardados.set(guardado, local);
          if (turno === this.turnoVista) this.ponerVista(local.url, local.tipo, guardado);
        },
        error: () => {
          if (turno === this.turnoVista) this.vista.set({ url: '', segura: '', tipo: 'otro', nombre: guardado });
        },
      });
    }

    private ponerVista(url: string, mime: string, nombre: string): void {
      const n = nombre.toLowerCase();
      const tipo = mime === 'application/pdf' || n.endsWith('.pdf') ? 'pdf' : mime.startsWith('image/') || /\.(png|jpe?g)$/.test(n) ? 'img' : 'otro';
      this.vista.set({ url, segura: this.sanitizer.bypassSecurityTrustResourceUrl(url), tipo, nombre });
    }

    /** Deja solo dígitos en la CLABE mientras se captura. */
    soloDigitosClabe(grupo: DocumentoGrupo): void {
      const control = grupo.controls.clabe;
      if (typeof control.value !== 'string') return;
      const valor = control.value.replace(/\D+/g, '');
      if (valor !== control.value) control.setValue(valor);
    }

    private vincularDatosLaborales(): void {
      const tipo = this.formulario?.get('tipoContratacion');
      const vigencia = this.formulario?.get('fechaVigencia');
      const ingreso = this.formulario?.get('fechaIngreso');
      const egreso = this.formulario?.get('fechaEgreso');

      if (tipo && vigencia) {
        tipo.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((valor) => {
          if (!requiereVigencia(valor) && vigencia.value !== null) {
            vigencia.setValue(null);
          }
          vigencia.updateValueAndValidity();
        });
      }

      if (ingreso && egreso) {
        ingreso.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          egreso.updateValueAndValidity();
          if (ingreso.dirty) egreso.markAsTouched();
        });
      }
    }
  // @HostBinding('class') protected readonly class = 'contents'; // Makes component host as if it was not there, can offer less css headaches. Assumes .contents{display:contents} css class exits
  // constructor() {}
}
