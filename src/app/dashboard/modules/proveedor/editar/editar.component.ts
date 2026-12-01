import { ConstanciaFiscalComponent } from '@shared/components/constancia-fiscal/constancia-fiscal.component';
import { switchMap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { constanciaDesdeResponse, constanciaFiscalGrupo, ConstanciaFiscalDto, prepararConstancia } from '@shared/components/constancia-fiscal/constancia-fiscal';
import { TelefonoDirective } from '@shared/directive/telefono.directive';
import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { CodigoPostalService } from '@core/services/codigo-postal.service';
import { CpHintComponent } from '@shared/components/cp-hint/cp-hint.component';
import { AutollenadoCodigoPostal, autollenarCodigoPostal } from '@shared/utils/codigo-postal.util';
import { CAMPOS_DOMICILIO_FISCAL, TabFormulario, tabConErrores } from '@shared/utils/form-tabs.util';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, effect, inject, signal, untracked, DestroyRef } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { ProveedorApiService } from '../services/proveedor.api.service';
import { NgTemplateOutlet } from '@angular/common';
import { ProveedorResponseDto } from '../services/dtos/proveedor.response.dto';
import { StatusBinaryReadOnlyComponent } from '../../../../shared/components/status-binary-read-only/status-binary-read-only.component';
import { alreadyTakenUpdate } from '@core/common/already-taken.validator';
import { Router, ActivatedRoute } from '@angular/router';
import { AppSharedModule } from '@shared/app-shared.module';
import { HeaderComponent } from '@shared/components/header/header.component';
import { DropdownModel } from '@shared/interface/dropdown.model';
import { TipoProveedorApiService } from '../../tipo-proveedor/services/tipo-proveedor.api.service';
import { ProveedorCreateDto } from '../services/dtos/proveedor.create.dto';
import { ProveedorUpdateDto } from '../services/dtos/proveedor.update.dto';
import { CommonService } from '@shared/services/common.service';

@Component({
  selector: 'app-editar',
  imports: [ConstanciaFiscalComponent, TelefonoDirective, FormPantallaComponent, CpHintComponent, BotonCancelarComponent, 
    AppPrimengModule, 
    ReactiveFormsModule, 
    MessageErrorComponent,  
    NgTemplateOutlet,
    HeaderComponent,
    AppSharedModule
  ],
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss',
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta detalle/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
  private readonly httpConstancia = inject(HttpClient);
  /** Sugerencias a partir del código postal (catálogo SEPOMEX). */
  cpAuto: AutollenadoCodigoPostal | null = null;
  private readonly codigoPostalService = inject(CodigoPostalService);
  private readonly destroyCp = inject(DestroyRef);


  // ===================== Pestañas =====================
  readonly tab = signal<string>('general');
  readonly tabs: TabFormulario[] = [
    { id: 'general', label: 'General', icono: 'pi pi-id-card', campos: ['nombreComercial', 'idsTipoProveedor', 'condicionPago', 'diasDeCredito', 'correo', 'telefono'] },
    { id: 'fiscal', label: 'Datos fiscales', icono: 'pi pi-file', campos: [...['tipoContribuyente', 'razonSocial', 'rfc'], ...CAMPOS_DOMICILIO_FISCAL] },
    { id: 'documentos', label: 'Documentos', icono: 'pi pi-file-pdf', campos: ['constanciaFiscal'] },
  ];

  tabIncompleta(campos: string[]): boolean {
    return tabConErrores(this.formulario, campos);
  }
  display = true;
  proveedorApiService = inject(ProveedorApiService);
  tipoProveedorApiService = inject(TipoProveedorApiService);
    commonService = inject(CommonService)

  fb = inject(FormBuilder);
  formulario = this.fb.group({
    constanciaFiscal: constanciaFiscalGrupo(),
    id:[''],
    nombreComercial: ['', [Validators.required]],
    // nombreComercial: ['', [Validators.required],[alreadyTaken(this.proveedorApiService,'?nombreComercial=')]],
    tipoContribuyente: [''],
    idsTipoProveedor: [<string[]>[], [Validators.required]],
    condicionPago: ['', [Validators.required]],
    diasDeCredito: [<number | null>null],
    correo: ['', [Validators.required]],
    telefono: ['', [Validators.required]],
    razonSocial:[''],
    rfc:[''],
    cp:[''],
    tipoVialidad:[''],
    nombreVialidad:[''],
    numExt:[''],
    numInt:[''],
    colonia:[''],
    localidad:[''],
    municipio:[''],
    entidadFederativa:[''],
    entreCalle:[''],
    calle:['']
  });
  messageService = inject(MessageService);

  tipoContribuyente:DropdownModel[] = [
    {
      name:'Físico',
      code:'FISICO'
    },
    {
      name:'Moral',
      code:'MORAL'
    }
  ]

  tipoProveedor:DropdownModel[] = []
  condicionPago:DropdownModel[] = this.commonService.getCondicionPago();
  router = inject(Router);
  route = inject(ActivatedRoute);
  titleTooltip:string = 'En el caso de contar con la Constancia de Situación Fiscal (CSF) para facturar la información debe ser idéntica a la constancia incluyendo: Mayúsculas y signos.'

  constructor(){
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      console.log('id',id);

      if (id) {
        this.formulario.patchValue({id:id})
        this.cargarDatos(this.formulario.getRawValue().id as string);

      }

    })
  }

  cargarDatos(id:string){
    this.proveedorApiService.getOne(id).subscribe((resp)=>{
      console.log(resp);

      this.formulario.patchValue({
        constanciaFiscal: constanciaDesdeResponse(resp.constanciaFiscal),
        nombreComercial:resp.nombreComercial,
        idsTipoProveedor: resp.tiposProveedor?.map(tipo => tipo.id) ?? (resp.idTipoProveedor ? [resp.idTipoProveedor] : []),
        condicionPago:resp.condicionPago?.toUpperCase(),
        diasDeCredito: resp.diasDeCredito ?? null,
        correo:resp.correo,
        telefono:resp.telefono,
        // infoFiscal y tipoContribuyente pueden venir vacíos; si truena aquí no se llena nada del formulario.
        tipoContribuyente:resp.infoFiscal?.tipoContribuyente?.toUpperCase() ?? '',
        razonSocial:resp.infoFiscal?.razonSocial,
        rfc:resp.infoFiscal?.rfc,
        cp:resp.infoFiscal?.codigoPostal,
        tipoVialidad:resp.infoFiscal?.tipoVialidad,
        nombreVialidad:resp.infoFiscal?.nombreVialidad,
        numExt:resp.infoFiscal?.numeroExterior,
        numInt:resp.infoFiscal?.numeroInterior,
        colonia:resp.infoFiscal?.colonia,
        localidad:resp.infoFiscal?.localidad,
        municipio:resp.infoFiscal?.municipio,
        entidadFederativa:resp.infoFiscal?.entidadFederativa,
        entreCalle:resp.infoFiscal?.calle1,
        calle:resp.infoFiscal?.calle2
        

      
        })

        console.log(this.formulario);

      })
      
    }
  


  ngOnInit(): void {
      this.cpAuto = autollenarCodigoPostal(this.formulario, { cp: 'cp', colonia: 'colonia', localidad: 'localidad', municipio: 'municipio', estado: 'entidadFederativa' }, this.codigoPostalService, this.destroyCp);
    this.tipoProveedorApiService.getAll().subscribe();
    // Días de crédito: solo con pago a crédito, y ahí obligatorios (igual que en clientes).
    const diasCtrl = this.formulario.get('diasDeCredito');
    const aplicarCredito = (valor: string | null) => {
      if (valor === 'CREDITO') {
        diasCtrl?.setValidators([Validators.required, Validators.min(1)]);
      } else {
        diasCtrl?.clearValidators();
        diasCtrl?.setValue(null, { emitEvent: false });
      }
      diasCtrl?.updateValueAndValidity({ emitEvent: false });
    };
    aplicarCredito(this.formulario.get('condicionPago')?.value ?? null);
    this.formulario.get('condicionPago')?.valueChanges.subscribe((v) => aplicarCredito(v ?? null));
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
    const formValue = this.formulario.getRawValue();

    const request:ProveedorUpdateDto = {
      nombreComercial:formValue.nombreComercial as string,
      idsTipoProveedor:formValue.idsTipoProveedor as string[],
      condicionPago:formValue.condicionPago as string,
      diasDeCredito: formValue.condicionPago === 'CREDITO' ? Number(formValue.diasDeCredito) : null,
      correo:formValue.correo as string,
      telefono:formValue.telefono as string,
      // tipoContribuyente:formValue.tipoContribuyente as string,
      enabled:true,
      informacionFiscal:{
        calle1:formValue.entreCalle as string,
        calle2:formValue.calle as string,
        entidadFederativa:formValue.entidadFederativa as string,
        razonSocial:formValue.razonSocial as string,
        rfc:formValue.rfc as string,
        codigoPostal:formValue.cp as string,
        tipoVialidad:formValue.tipoVialidad as string,
        nombreVialidad:formValue.nombreVialidad as string,
        numeroExterior:formValue.numExt as string,
        numeroInterior:formValue.numInt as string,
        colonia:formValue.colonia as string,
        localidad:formValue.localidad as string,
        municipio:formValue.municipio as string,
        tipoContribuyente:formValue.tipoContribuyente as string
      }

    }

    prepararConstancia(this.httpConstancia, 'proveedor', this.formulario.controls.constanciaFiscal)
      .pipe(switchMap((constanciaFiscal) => this.proveedorApiService.update({ ...request, constanciaFiscal },this.formulario.getRawValue().id as string))).subscribe((resp)=>{
      console.log(resp);
        this.formulario.reset();
        this.router.navigate(['../../'], { relativeTo: this.route });
        this.messageService.clear();
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Actualización exitosa!',
          detail: 'Se ha actualizado el proveedor',
        });
    },(error)=>{
      console.log(error);
    })


    // this.proveedorApiService
    //   .create({
    //     nombre: this.formulario.getRawValue().nombre!,
    //     razonSocial: formValue.alias!
    //   })
    //   .subscribe((resp) => {
    //     this.display = false;
    //     this.formulario.reset();
    //     this.messageService.clear();
    //     this.messageService.add({
    //       key: 'top-right',
    //       severity: 'success',
    //       summary: '¡Registro exitoso!',
    //       detail: 'Se ha registrado el proveedor',
    //     });
    //   });
  }
  handleHide(){
    this.formulario.reset();
  }
  validarRegistros(){
    this.submit();
  }
}
