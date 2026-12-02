import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { NgTemplateOutlet } from '@angular/common';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, ViewChild, computed, inject, signal } from '@angular/core';
import { TarjetaDetalleComponent, SeccionDetalle, fechaDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { MedidorResponseDto } from '../services/dtos/medidor.response.dto';
import { LITROS_POR_M3, formatoLitros, formatoM3 } from '../utils/equivalencia-m3.pipe';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { alreadyTaken } from '@core/common/already-taken.validator';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { AppSharedModule } from '@shared/app-shared.module';
import { MessageService } from 'primeng/api';
import { FormComponent } from '../form/form.component';
import { MedidorApiService } from '../services/medidor.api.service';
import { FueraEspecificacionDto } from '../../fuera-especificacion/services/fuera-especificacion-dto';
import { MedidorUpdateDto } from '../services/dtos/medidor.update.dto';
import { MedidorCreateDto } from '../services/dtos/medidor.create.dto';
import { ALERTA_CONSUMO_PATRON, alertaConsumoParaGuardar } from '../utils/alerta-consumo';

@Component({
  selector: 'app-editar-medidor',
  standalone: true,
  imports: [FormPantallaComponent, BotonCancelarComponent, 
    AppPrimengModule,
    ReactiveFormsModule,
    MessageErrorComponent,
    NgTemplateOutlet,
    HeaderComponent,
    AppSharedModule,
    FormComponent,
    TarjetaDetalleComponent,
  ],
  templateUrl: './editar.component.html',
})
export class EditarComponent {
  /** Abierto desde «Ver detalle» (ruta detalle/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
  medidorApi = inject(MedidorApiService);
  fb = inject(FormBuilder);
  router = inject(Router);
  route = inject(ActivatedRoute);
  messageService = inject(MessageService);
  @ViewChild(FormComponent) formComponent!: FormComponent;

  formulario = this.fb.group<{ [key: string]: any }>({
    nombre: ['', [Validators.required], [alreadyTaken(this.medidorApi, '?nombre=')]],
    alias: ['', [Validators.required]],
    idsSistemasAlmacenamiento: [[], [Validators.required]],
    unidadMedicion: ['', [Validators.required]],
    medicionInicial: [{value:0,disabled:true}, [Validators.required, Validators.min(0)]],
    tipoAgua: ['POTABLE', [Validators.required]],
    alertaConsumoLitros: [null as number | null, [Validators.pattern(ALERTA_CONSUMO_PATRON)]],
    id: ['', [Validators.required]],
  });

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<MedidorResponseDto | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    const tiposAgua: Record<string, string> = { POTABLE: 'Potable', DESMINERALIZADA: 'Desmineralizada', PURIFICADA: 'Purificada' };
    const litros = (valor?: number | null) =>
      valor == null ? null : `${formatoLitros.format(valor)} LTS (${formatoM3.format(valor / LITROS_POR_M3)} m3)`;
    const nombreMedidor = (m?: { nombre?: string | null; alias?: string | null } | null) =>
      m ? [m.nombre, m.alias ? `(${m.alias})` : ''].filter(Boolean).join(' ') : null;
    const padre = this.buscarPadre(this.medidorApi.listAll(), r.idMedidor);
    return [
      {
        titulo: 'Datos del medidor',
        icono: 'fa-solid fa-gauge-high',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'Alias', valor: r.alias },
          { etiqueta: 'Tipo de agua', valor: r.tipoAgua ? tiposAgua[r.tipoAgua] ?? r.tipoAgua : null },
          { etiqueta: 'Unidad de medición', valor: r.unidadMedida ? [r.unidadMedida.nombre, r.unidadMedida.alias ? `(${r.unidadMedida.alias})` : ''].filter(Boolean).join(' ') : null },
          { etiqueta: 'Alerta de consumo', valor: r.alertaConsumoLitros != null ? litros(r.alertaConsumoLitros) : 'Sin alerta' },
          { etiqueta: 'Sistemas de almacenamiento', lista: (r.sistemasDeAlmacenamiento ?? []).map((s) => nombreMedidor(s) ?? '') },
        ],
      },
      {
        titulo: 'Última medición',
        icono: 'fa-solid fa-chart-line',
        campos: [
          { etiqueta: 'Lectura', valor: litros(r.ultimaMedicion) },
          { etiqueta: 'Fecha', valor: fechaDetalle(r.fechaUltimaMedicion) ?? 'Sin lecturas' },
        ],
      },
      {
        titulo: 'Jerarquía',
        icono: 'fa-solid fa-sitemap',
        campos: [
          { etiqueta: 'Medidor padre', valor: padre ? nombreMedidor(padre) : this.medidorApi.listAll().length ? 'Sin padre (raíz)' : null },
          { etiqueta: 'Medidores hijos', lista: (r.medidoresHijos ?? []).map((h) => nombreMedidor(h) ?? '') },
        ],
      },
      {
        titulo: 'Reemplazo',
        icono: 'fa-solid fa-right-left',
        campos: [
          { etiqueta: 'Estado', valor: r.reemplazadoPor ? 'Reemplazado (ya no recibe lecturas)' : 'En uso' },
          { etiqueta: 'Reemplazado por', valor: nombreMedidor(r.reemplazadoPor) },
          { etiqueta: 'Fecha de reemplazo', valor: fechaDetalle(r.fechaReemplazo) },
          { etiqueta: 'Reemplaza a', valor: nombreMedidor(r.reemplazaA) },
        ],
      },
    ];
  });

  /** Medidor que tiene a `id` entre sus hijos (busca en todo el árbol). */
  private buscarPadre(lista: MedidorResponseDto[], id: string): MedidorResponseDto | null {
    for (const m of lista) {
      const hijos = m.medidoresHijos ?? [];
      if (hijos.some((h) => h.idMedidor === id)) return m;
      const enHijos = this.buscarPadre(hijos, id);
      if (enHijos) return enHijos;
    }
    return null;
  }

  constructor() {
    // El medidor padre se obtiene de la lista general (la de la pantalla principal si ya está cargada).
    if (this.soloLectura && this.medidorApi.listAll().length === 0) this.medidorApi.getAll().subscribe();
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.cargarDatos(id);
      }
    });
  }

  cargarDatos(id: string) {
    this.medidorApi.getOne(id).subscribe((resp) => {
      this.detalle.set(resp);
      // Aseguramos que siempre sea un array
      const sistemas = Array.isArray(resp.sistemasDeAlmacenamiento)
        ? resp.sistemasDeAlmacenamiento
        : resp.sistemasDeAlmacenamiento
          ? [resp.sistemasDeAlmacenamiento]
          : [];
      this.formulario.patchValue({
        nombre: typeof resp.nombre === 'string' ? resp.nombre : '',
        alias: typeof resp.alias === 'string' ? resp.alias : '',
        idsSistemasAlmacenamiento: Array.isArray(resp.sistemasDeAlmacenamiento)
          ? resp.sistemasDeAlmacenamiento.map((s) => s.id)
          : [],
        unidadMedicion: typeof resp.unidadMedida?.idUnidadDeMedida === 'string' ? resp.unidadMedida.idUnidadDeMedida : '',
        medicionInicial: resp.ultimaMedicion ?? 0,
        tipoAgua: typeof resp.tipoAgua === 'string' ? resp.tipoAgua : '',
        alertaConsumoLitros: resp.alertaConsumoLitros ?? null,
        id: typeof id === 'string' ? id : '',
      }, { emitEvent: false });
    });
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
    const form = this.formulario.getRawValue();
    const idsSistemasAlmacenamiento = Array.isArray(form['idsSistemasAlmacenamiento'])
      ? form['idsSistemasAlmacenamiento']
      : form['idsSistemasAlmacenamiento']
        ? [form['idsSistemasAlmacenamiento']]
        : [];
    const request: MedidorCreateDto = {
      nombre: typeof form['nombre'] === 'string' ? form['nombre'] : '',
      alias: typeof form['alias'] === 'string' ? form['alias'] : '',
      idsSistemasAlmacenamiento,
      unidadMedicion: typeof form['unidadMedicion'] === 'string' ? form['unidadMedicion'] : '',
      // medicionInicial: parseFloat(form['medicionInicial'] as any),
      tipoAgua: typeof form['tipoAgua'] === 'string' ? form['tipoAgua'] as any : '',
      alertaConsumoLitros: alertaConsumoParaGuardar(form['alertaConsumoLitros']),
    };
    this.medidorApi.update(request, typeof form['id'] === 'string' ? form['id'] : '').subscribe(() => {
      this.formulario.reset();
      this.messageService.clear();
      this.router.navigate(['../../'], { relativeTo: this.route });
      this.messageService.add({
        key: 'top-right',
        severity: 'success',
        summary: '¡Actualización exitosa!',
        detail: 'Se ha actualizado el medidor',
      });
    });
  }

  handleHide() {
    this.formulario.reset();
  }
}
