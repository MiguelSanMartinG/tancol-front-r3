import { ConstanciaFiscalComponent } from '@shared/components/constancia-fiscal/constancia-fiscal.component';
import { TelefonoDirective } from '@shared/directive/telefono.directive';
import { CodigoPostalService } from '@core/services/codigo-postal.service';
import { CpHintComponent } from '@shared/components/cp-hint/cp-hint.component';
import { AutollenadoCodigoPostal, autollenarCodigoPostal } from '@shared/utils/codigo-postal.util';
import { CAMPOS_DOMICILIO_FISCAL, TabFormulario, tabConErrores } from '@shared/utils/form-tabs.util';
import { CommonModule } from '@angular/common';
import { Component, computed, inject, Input, OnInit, Signal, signal, DestroyRef } from '@angular/core';
import { FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SelectModel } from '@core/common/select.model';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { TipoEmpleadoApiService } from '../../tipo-empleado/services/tipo-empleado.api.service';
import { DepartamentoApiService } from '../../departamento/services/departamento.api.service';
import { DropdownModel } from '@shared/interface/dropdown.model';
import { TipoClienteApiService } from '../../tipo-cliente/services/tipo-cliente.api.service';
import { RutasApiService } from '../../rutas/services/rutas-api.service';
import { CommonService } from '@shared/services/common.service';

@Component({
  selector: 'app-form',
  templateUrl: './form.component.html',
    styleUrl: './form.component.scss',
  imports: [ConstanciaFiscalComponent, TelefonoDirective, CpHintComponent, 
    MessageErrorComponent,
    ReactiveFormsModule,
    CommonModule,
    AppSharedModule,
    AppPrimengModule
  ],
})
export class FormComponent implements OnInit {
  /** Sugerencias a partir del código postal (catálogo SEPOMEX). */
  cpAuto: AutollenadoCodigoPostal | null = null;
  private readonly codigoPostalService = inject(CodigoPostalService);
  private readonly destroyCp = inject(DestroyRef);


  // ===================== Pestañas =====================
  readonly tab = signal<string>('general');
  readonly tabs: TabFormulario[] = [
    { id: 'general', label: 'General', icono: 'pi pi-id-card', campos: ['nombre', 'tipoCliente', 'condicionPago', 'ruta', 'diasCredito', 'correo', 'telefono', 'clienteDesde', 'comentario'] },
    { id: 'fiscal', label: 'Datos fiscales', icono: 'pi pi-file', campos: [...['tipoContribuyenteInfofiscal', 'razonSocial', 'rfc'], ...CAMPOS_DOMICILIO_FISCAL] },
    { id: 'documentos', label: 'Documentos', icono: 'pi pi-file-pdf', campos: ['constanciaFiscal'] },
  ];

  tabIncompleta(campos: string[]): boolean {
    return tabConErrores(this.formulario, campos);
  }

  /** El aviso del valor anterior solo se muestra cuando hay uno. */
  mostrarAnterior(valor: string | null | undefined): boolean {
    return !!valor && valor.trim() !== '' && valor.trim() !== '-';
  }

  @Input() formulario!:FormGroup;
  @Input() readonly:boolean = false;
  @Input() nombreComercialAnterior: string = '-';
  @Input() razonSocialAnterior: string = '-';
  tipoCliente = inject(TipoClienteApiService);
  commonService = inject(CommonService)
  ruta = inject (RutasApiService);
  titleTooltip:string = 'En el caso de contar con la Constancia de Situación Fiscal (CSF) para facturar la información debe ser idéntica a la constancia incluyendo: Mayúsculas y signos.'

   tipoContribuyente:DropdownModel[] = [
      {
        name:'Física',
        code:'FISICA'
      },
      {
        name:'Moral',
        code:'MORAL'
      }
    ]
    condicionPago:DropdownModel[] = this.commonService.getCondicionPago();

  listaTipoClienteSelecccionar: Signal<SelectModel[]> = computed(() => {
      if (this.tipoCliente.listAll().length > 0) {
        return this.tipoCliente.listAll().map((row) => ({
          label: row.nombre,
          value: row.idTiposClientes,
        }));
      } else {
        return [];
      }
    });
  
  listaRutasSeleccionar: Signal<SelectModel[]> = computed(() => {
      if (this.ruta.listAll().length > 0) {
        return this.ruta.listAll().map((row) => ({
          label: row.nombre,
          value: row.id,
        }));
      } else {
        return [];
      }
    });

    ngOnInit(): void {
      this.cpAuto = autollenarCodigoPostal(this.formulario, { cp: 'cp', colonia: 'colonia', localidad: 'localidad', municipio: 'municipio', estado: 'entidadFederativa' }, this.codigoPostalService, this.destroyCp);
      this.tipoCliente.getAll().subscribe();
      this.ruta.getAll().subscribe();
      const diasCtrl = this.formulario.get('diasCredito');
      const condPagoCtrl = this.formulario.get('condicionPago');

      const applyCreditoValidators = (value: string | null) => {
        if (value === 'CREDITO') {
          diasCtrl?.setValidators([Validators.required, Validators.min(1)]);
        } else {
          diasCtrl?.clearValidators();
          diasCtrl?.setValue('');
        }
        diasCtrl?.updateValueAndValidity();
      };

      applyCreditoValidators(condPagoCtrl?.value);
      condPagoCtrl?.valueChanges.subscribe(applyCreditoValidators);
    }
}
