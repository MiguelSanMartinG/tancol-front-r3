import { FormPantallaComponent } from '@shared/components/form-pantalla/form-pantalla.component';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { ImagePickerComponent } from '@shared/components/image-picker/image-picker.component';
import { environment } from '../../../../../environments/environment';
import { HeaderComponent } from '@shared/components/header/header.component';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { UploadFileApiService } from '@shared/services/upload-file.api.service';
import { TipoEquipoApiService } from '../../tipo-equipo/services/tipo-equipo.api.service';
import { EquipoApiService } from '../services/equipo.api.service';
import { EquipoDto } from '../services/equipo.dto';
import { EquipoResponse } from '../services/equipo.response';

@Component({ selector: 'app-equipo-editar', templateUrl: './editar.component.html', styleUrl: './editar.component.scss', imports: [FormPantallaComponent, ImagePickerComponent, BotonCancelarComponent, AppPrimengModule, ReactiveFormsModule, AppSharedModule, HeaderComponent, MessageErrorComponent, TarjetaDetalleComponent] })
export class EquipoEditarComponent implements OnInit {
  /** Abierto desde «Ver detalle» (ruta detalle/:id): solo consulta. */
  readonly soloLectura = inject(ActivatedRoute).snapshot.data['soloLectura'] === true;
  api = inject(EquipoApiService); tipoApi = inject(TipoEquipoApiService); uploadApi = inject(UploadFileApiService); fb = inject(FormBuilder); router = inject(Router); route = inject(ActivatedRoute); messageService = inject(MessageService);
  tipos: any[] = []; archivo: File | null = null; id = '';
  clienteAsignado: EquipoResponse['clienteAsignado'] = null;
  formulario = this.fb.group({ nombre: ['', Validators.required], sku: [''], idTipoEquipo: ['', Validators.required], descripcion: [''], marca: [''], modelo: [''], idImagen: [''] });
  ngOnInit() { this.tipoApi.getAll().subscribe(items => this.tipos = items.filter(item => item.enabled !== false).map(item => ({ label: item.nombre, value: item.id }))); const id = this.route.snapshot.paramMap.get('id'); if (id) { this.id = id; this.api.getOne(id).subscribe(item => { this.detalle.set(item); this.clienteAsignado = item.clienteAsignado; this.formulario.patchValue({ ...item, idTipoEquipo: item.tipoEquipo?.id }); }); } }
  readonly imagenesUrl = `${environment.apiUrl}images/`;

  /** Respuesta completa para la tarjeta de «Ver detalle». */
  readonly detalle = signal<EquipoResponse | null>(null);
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.detalle();
    if (!r) return [];
    const estados: Record<string, string> = { DISPONIBLE: 'Disponible', ASIGNADO: 'Asignado', BAJA: 'Baja' };
    return [
      {
        titulo: 'Información general',
        icono: 'fa-regular fa-file-lines',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'SKU', valor: r.sku },
          { etiqueta: 'Tipo de equipo', valor: r.tipoEquipo?.nombre },
          { etiqueta: 'Estado', valor: r.estado ? estados[r.estado] ?? r.estado : null },
          { etiqueta: 'Marca', valor: r.marca },
          { etiqueta: 'Modelo', valor: r.modelo },
          { etiqueta: 'Descripción', valor: r.descripcion, completo: true },
        ],
      },
      {
        titulo: 'Cliente asignado',
        icono: 'fa-solid fa-store',
        campos: [
          { etiqueta: 'Nombre comercial', valor: r.clienteAsignado?.nombreComercial ?? 'Sin asignar' },
          { etiqueta: 'Tipo de cliente', valor: r.clienteAsignado?.tipoDeCliente?.nombre },
        ],
      },
    ];
  });
  guardar() { if (this.formulario.invalid) { this.formulario.markAllAsTouched(); return; } if (this.archivo) this.uploadApi.create(this.archivo).subscribe(resp => this.enviar(resp.fileName)); else this.enviar(this.formulario.value.idImagen || ''); }
  private enviar(idImagen: string) { this.api.update({ ...this.formulario.getRawValue(), idImagen } as EquipoDto, this.id).subscribe(() => { this.messageService.add({ severity: 'success', summary: 'Actualización exitosa', detail: 'Se actualizó el equipo.' }); this.router.navigate(['../../'], { relativeTo: this.route }); }); }
}
