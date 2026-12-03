import { constanciaDesdeResponse, constanciaFiscalGrupo, ConstanciaFiscalDto, prepararConstancia } from '@shared/components/constancia-fiscal/constancia-fiscal';
import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { NgTemplateOutlet } from '@angular/common';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { telefonoLegible } from '@shared/directive/telefono.directive';
import { CommonService } from '@shared/services/common.service';
import { ClienteResponse } from '../services/cliente.response';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { FormComponent } from '../form/form.component';
import { Router, ActivatedRoute } from '@angular/router';
import { HeaderComponent } from '@shared/components/header/header.component';
import { MessageService } from 'primeng/api';
import { ClienteDTO } from '../services/cliente.dto';
import { ClienteApiService } from '../services/cliente.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-detalle',
  templateUrl: './detalle.component.html',
  styleUrls: ['./detalle.component.scss'],
    imports: [FormPantallaComponent, BotonRegresarComponent, BotonCancelarComponent, 
      AppPrimengModule, 
      ReactiveFormsModule, 
      MessageErrorComponent,  
      NgTemplateOutlet,
      HeaderComponent,
      AppSharedModule,
      FormComponent,
      TarjetaDetalleComponent
    ],
})
export class DetalleComponent {

    clienteApiService = inject(ClienteApiService);
    fb = inject(FormBuilder);
    router = inject(Router);
  route = inject(ActivatedRoute);
  nombreComercialAnterior = '-';
  razonSocialAnterior = '-';
  formulario = this.fb.group({
    constanciaFiscal: constanciaFiscalGrupo(),
    nombre: ['', [Validators.required],[]],
    tipoContribuyente: ['', ],
    comentario:[''],
    tipoCliente: ['', [Validators.required]],
    condicionPago: ['', [Validators.required]],
    diasCredito:[''],
    limiteCredito: [null as number | null],
    correo: [''],
    ruta:['',[]],
    telefono: [''],
    clienteDesde: ['', [Validators.required]],
    tipoContribuyenteInfofiscal: ['', []],
    razonSocial:['', []],
    rfc:['', []],
    cp:['', []],
    tipoVialidad:['', []],
    nombreVialidad:['', []],
    numExt:['', []],
    numInt:[''],
    colonia:['', []],
    localidad:['', []],
    municipio:['', []],
    entidadFederativa:['', []],
    entreCalle:['', []],
    calle:['', []],
    id:['', []]

  });
    messageService = inject(MessageService);
  private readonly condicionesPago = inject(CommonService).getCondicionPago();
  /** Último nombre comercial / razón social distintos al actual (historial). */
  readonly anteriores = signal<{ nombre: string | null; razon: string | null }>({ nombre: null, razon: null });

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<ClienteResponse | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    const f = r.informacionFiscal;
    const anteriores = this.anteriores();
    const contribuyentes: Record<string, string> = { FISICA: 'Física', FISICO: 'Física', MORAL: 'Moral' };
    const contribuyente = (v?: string | null) => (v ? contribuyentes[v.toUpperCase()] ?? v : null);
    const condicion = r.tipoPago?.toUpperCase();
    const constancia = r.constanciaFiscal;
    const ruta = r.rutaAsociada;
    return [
      {
        titulo: 'Datos generales',
        icono: 'fa-solid fa-id-card',
        campos: [
          { etiqueta: 'Nombre comercial', valor: r.nombreComercial },
          { etiqueta: 'Nombre comercial anterior', valor: anteriores.nombre },
          { etiqueta: 'Número de cliente', valor: r.noCliente },
          { etiqueta: 'Tipo de cliente', valor: r.tipoDeCliente?.nombre },
          { etiqueta: 'Condición de pago', valor: this.condicionesPago.find((c) => c.code === condicion)?.name ?? r.tipoPago },
          { etiqueta: 'Días de crédito', valor: condicion === 'CREDITO' && r.diasDeCredito != null ? `${r.diasDeCredito} días` : null },
          { etiqueta: 'Límite de crédito', valor: condicion === 'CREDITO' ? (r.limiteCredito != null ? Number(r.limiteCredito).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }) : 'Sin límite') : null },
          { etiqueta: 'Ruta asociada', valor: ruta ? [ruta.numero ? `#${ruta.numero}` : '', ruta.nombre].filter(Boolean).join(' · ') : 'Sin ruta' },
          { etiqueta: 'Cliente desde', valor: fechaSolo(r.fechaAlta) },
          { etiqueta: 'Es empleado', valor: r.esEmpleado == null ? null : r.esEmpleado ? 'Sí' : 'No' },
          { etiqueta: 'Comentarios', valor: r.comentario, completo: true },
        ],
      },
      {
        titulo: 'Contacto',
        icono: 'fa-solid fa-address-book',
        campos: [
          { etiqueta: 'Correo', valor: r.correo },
          { etiqueta: 'Teléfono', valor: telefonoLegible(r.telefono) },
        ],
      },
      {
        titulo: 'Datos fiscales',
        icono: 'fa-solid fa-file-invoice',
        campos: [
          { etiqueta: 'Tipo de contribuyente', valor: contribuyente(f?.tipoContribuyente ?? r.tipoContribuyente) },
          { etiqueta: 'Razón social', valor: f?.razonSocial },
          { etiqueta: 'Razón social anterior', valor: anteriores.razon },
          { etiqueta: 'RFC', valor: f?.rfc },
        ],
      },
      {
        titulo: 'Domicilio fiscal',
        icono: 'fa-solid fa-location-dot',
        campos: [
          { etiqueta: 'Código postal', valor: f?.codigoPostal },
          { etiqueta: 'Tipo de vialidad', valor: f?.tipoVialidad },
          { etiqueta: 'Nombre de vialidad', valor: f?.nombreVialidad },
          { etiqueta: 'Número exterior', valor: f?.numeroExterior },
          { etiqueta: 'Número interior', valor: f?.numeroInterior },
          { etiqueta: 'Colonia', valor: f?.colonia },
          { etiqueta: 'Localidad', valor: f?.localidad },
          { etiqueta: 'Municipio o demarcación', valor: f?.municipio },
          { etiqueta: 'Entidad federativa', valor: f?.entidadFederativa },
          { etiqueta: 'Entre calle', valor: f?.calle1 },
          { etiqueta: 'Y calle', valor: f?.calle2 },
        ],
      },
      {
        titulo: 'Constancia de situación fiscal',
        icono: 'fa-solid fa-file-pdf',
        campos: [
          { etiqueta: 'Archivo', valor: constancia?.archivo ? 'Cargada' : 'Sin constancia' },
          { etiqueta: 'Fecha de emisión', valor: fechaSolo(constancia?.fechaEmision) },
          { etiqueta: 'Vigencia', valor: constancia?.archivo ? (fechaSolo(constancia.fechaVigencia, true) ?? 'Sin vigencia') : null },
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
    this.clienteApiService.getOne(id).subscribe((resp)=>{
      this.detalle.set(resp);
      forkJoin({
        historialNombre: this.clienteApiService.getUltimoNombreComercial(id),
        historialRazon: this.clienteApiService.getUltimaRazonSocial(id),
      }).subscribe(({ historialNombre, historialRazon }) => {
        this.nombreComercialAnterior = historialNombre || '-';
        this.razonSocialAnterior = historialRazon || '-';
        // Solo se muestra si es distinto al actual (igual que en el formulario).
        const distinto = (anterior: string | null | undefined, actual: string | null | undefined) =>
          anterior && anterior.trim() && anterior.trim() !== '-' && anterior.trim() !== (actual ?? '').trim() ? anterior : null;
        this.anteriores.set({
          nombre: distinto(historialNombre, resp.nombreComercial),
          razon: distinto(historialRazon, resp.informacionFiscal?.razonSocial),
        });
      });

      this.formulario.patchValue({
        constanciaFiscal: constanciaDesdeResponse(resp.constanciaFiscal),
        nombre:resp.nombreComercial,
        tipoContribuyente: resp.tipoContribuyente,
        ruta:resp.rutaAsociada?.id,
        tipoCliente: resp.tipoDeCliente.idTipoCliente,
        condicionPago: resp.tipoPago,
        diasCredito: resp.diasDeCredito?.toString(),
        limiteCredito: resp.limiteCredito ?? null,
        correo: resp.correo,
        telefono: resp.telefono,
        clienteDesde:<any> new Date(resp.fechaAlta),
        tipoContribuyenteInfofiscal: resp.informacionFiscal?.tipoContribuyente,
        razonSocial:resp.informacionFiscal?.razonSocial,
        rfc:resp.informacionFiscal?.rfc,
        cp:resp.informacionFiscal?.codigoPostal,
        tipoVialidad:resp.informacionFiscal?.tipoVialidad,
        nombreVialidad:resp.informacionFiscal?.nombreVialidad,
        numExt:resp.informacionFiscal?.numeroExterior,
        numInt:resp.informacionFiscal?.numeroInterior,
        colonia:resp.informacionFiscal?.colonia,
        localidad:resp.informacionFiscal?.localidad,
        municipio:resp.informacionFiscal?.municipio,
        entidadFederativa:resp.informacionFiscal?.entidadFederativa,
        entreCalle:resp.informacionFiscal?.calle1,
        calle:resp.informacionFiscal?.calle2,
        id:id
      });
      this.formulario.disable({ emitEvent: false });
      })
    }

    validarRegistros() {
      console.log(this.formulario);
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
    let request:ClienteDTO = {
      comentario:formValue.comentario!,
      correo: formValue.correo!,
      idRuta: formValue.ruta!,
      diasDeCredito:(formValue.diasCredito != '')?parseFloat(formValue.diasCredito!):0,
      limiteCredito: formValue.condicionPago === 'CREDITO' && formValue.limiteCredito != null ? Number(formValue.limiteCredito) : null,
      fechaAlta: formValue.clienteDesde!,
      nombreComercial: formValue.nombre!,
      telefono: formValue.telefono!,
      idTipoDeCliente: formValue.tipoCliente!,
      // tipoContribuyente: formValue.tipoContribuyente!,
      tipoPago: formValue.condicionPago!,
      informacionFiscal:{
        calle1: formValue.calle!,
        calle2: formValue.calle!,
        codigoPostal: formValue.cp!,
        colonia: formValue.colonia!,
        entidadFederativa: formValue.entidadFederativa!,
        localidad: formValue.localidad!,
        municipio: formValue.municipio!,
        nombreVialidad: formValue.nombreVialidad!,
        numeroExterior: formValue.numExt!,
        numeroInterior: formValue.numInt!,
        razonSocial: formValue.razonSocial!,
        rfc: formValue.rfc!,
        tipoContribuyente: formValue.tipoContribuyenteInfofiscal || null,
        tipoVialidad: formValue.tipoVialidad!,
      }
    }

      console.log(request)
      this.clienteApiService.update(request,formValue.id!).subscribe((resp) => {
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

/** 'yyyy-MM-dd' (o ISO) -> «12 nov 2026»; con `marcarVencida` agrega «(vencida)» si ya pasó. */
function fechaSolo(valor?: string | null, marcarVencida = false): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? '');
  if (!m) return null;
  const fecha = new Date(+m[1], +m[2] - 1, +m[3]);
  const texto = fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  const hoy = new Date();
  const vencida = fecha.getTime() < new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  return marcarVencida && vencida ? `${texto} (vencida)` : texto;
}
