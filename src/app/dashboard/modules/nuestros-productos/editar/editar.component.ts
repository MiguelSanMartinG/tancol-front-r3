import { environment } from '../../../../../environments/environment';
import { BotonCancelarComponent } from '@shared/components/boton-cancelar/boton-cancelar.component';
import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { Component, computed, effect, EventEmitter, inject, OnInit, Output, Signal, signal, untracked } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { RegistrarCategoriaProductoComponent } from "../../categoria-producto/registrar/registrar.component";
import { SelectModel } from '@core/common/select.model';
import { CategoriaProductoApiService } from '../../categoria-producto/services/categoria-producto.api.service';
import { UploadFileApiService } from '@shared/services/upload-file.api.service';
import { NuestrosProductosService } from '../service/nuestros-productos.service';
import { NuestrosProductosResponse } from '../service/nuestros-productos.response';
import { CategoriaNuestrosProductosApiService } from '../../categoria-nuestros-productos/service/categoria-nuestros-productos-api.service';
import { NuestrosProductosDTO } from '../service/nuestros-productos.DTO';
import { StatusBinaryReadOnlyComponent } from '@shared/components/status-binary-read-only/status-binary-read-only.component';
import { UnidadMedidaService } from '../../unidades-medida/service/unidad-medida.service';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';

@Component({
  selector: 'app-editar',
    imports: [BotonCancelarComponent, RequiredMarkerDirective, AppPrimengModule, ReactiveFormsModule, MessageErrorComponent, NgTemplateOutlet, 
      RegistrarCategoriaProductoComponent,
    StatusBinaryReadOnlyComponent,
    CommonModule,
    TarjetaDetalleComponent,
    ],
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss'
})
export class EditarComponent implements OnInit  {
  /** Abierto desde «Ver detalle»: solo consulta. */
  readonly soloLectura = signal(false);
  /** Categorías activas de productos Tancol para el selector. */
  readonly categorias = signal<{ idCategoriaComercial: string; nombre: string }[]>([]);
  @Output() saved = new EventEmitter<void>();
  display = false;
  isUpload = false;
  productoApiService = inject(NuestrosProductosService);
      unidadMedidaApiService = inject (UnidadMedidaService)
  
    categoriaProductoApiService = inject(CategoriaNuestrosProductosApiService);
  itemDto = signal<NuestrosProductosResponse | null>(null);
  fb = inject(FormBuilder);
  formulario = this.fb.group({
    id:['',Validators.required],
    nombre: ['', Validators.required],
    sku: [''],
    alias: [''],
    codigoBarras: [''],
    precio:[0],
    descripcion: [''],
    categoriaProducto: ['', [Validators.required]],
    unidadMedida:['',[Validators.required]],
    presentacion: [0],
    image: [
      {
        file: <any> null,
        url: <any> null,
      },
    ],
    enabled:[false,Validators.required]
  });
    uploadFileApi = inject(UploadFileApiService);
  
  listaCategoriaProductoSelecccionar: Signal<SelectModel[]> = computed(() => {
      // Incluye la categoría guardada aunque esté inactiva, para que no se vea vacía al editar.
      const actual = this.itemDto()?.categoriaProductoComercial;
      const lista = actual && !this.categorias().some((c) => c.idCategoriaComercial === actual.idCategoriaComercial)
        ? [...this.categorias(), actual]
        : this.categorias();
      if (lista.length > 0) {
      return lista.map((row) => ({
          label: row.nombre,
          value: row.idCategoriaComercial,
        }));
      }else{
        return [];
      }
    });

          listaUnidadMedidaSeleccionar: Signal<SelectModel[]> = computed(() => {
    if (this.unidadMedidaApiService.listAll().length > 0) {
      return this.unidadMedidaApiService.listAll().map((row) => ({
        label: row.nombre,
        value: row.idUnidadDeMedida,
      }));
    } else {
      return [];
    }
  });
  messageService = inject(MessageService);

  /** Datos de la tarjeta de «Ver detalle». */
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.itemDto();
    if (!r) return [];
    const unidad = r.unidadMedidaDefault;
    const nombreUnidad = unidad ? (unidad.alias && unidad.alias !== unidad.nombre ? `${unidad.nombre} (${unidad.alias})` : unidad.nombre) : null;
    return [
      {
        titulo: 'Información general',
        icono: 'fa-regular fa-file-lines',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'SKU', valor: r.sku },
          { etiqueta: 'Alias', valor: r.alias },
          { etiqueta: 'Código de barras', valor: r.codigoBarras },
          { etiqueta: 'Categoría', valor: r.categoriaProductoComercial?.nombre },
          { etiqueta: 'Descripción', valor: r.descripcion, completo: true },
        ],
      },
      {
        titulo: 'Presentación y precio',
        icono: 'fa-solid fa-tag',
        campos: [
          { etiqueta: 'Unidad de medida', valor: nombreUnidad },
          {
            etiqueta: 'Presentación',
            valor: r.presentacion != null ? `${Number(r.presentacion).toLocaleString('es-MX', { maximumFractionDigits: 4 })} ${unidad?.nombre ?? ''}`.trim() : null,
          },
          {
            etiqueta: 'Precio base',
            valor: r.precio != null ? Number(r.precio).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }) : null,
          },
        ],
      },
    ];
  });

  constructor(){
    effect( ()=> {
      if(this.itemDto() !== null){
        untracked(() => {

          console.log(this.itemDto());
          console.log(this.listaCategoriaProductoSelecccionar());
          let cat = []
          let categoria = this.listaCategoriaProductoSelecccionar().find(value => {
            return value.label === this.itemDto()?.categoriaProductoComercial.nombre;
          });

          console.log(categoria);

          this.formulario.patchValue({
            id:this.itemDto()!.idProductoComercial,
            nombre:this.itemDto()!.nombre,
            sku: this.itemDto()!.sku,
            alias: this.itemDto()!.alias,
            codigoBarras: this.itemDto()!.codigoBarras ?? '',
            // Por id: antes se buscaba por nombre en una lista que a veces aún no llegaba y quedaba vacía.
            categoriaProducto: this.itemDto()!.categoriaProductoComercial?.idCategoriaComercial ?? categoria?.value ?? '',
            descripcion: this.itemDto()!.descripcion,
            precio:this.itemDto()!.precio,
            enabled:this.itemDto()!.enabled,
                unidadMedida:this.itemDto()!.unidadMedidaDefault.idUnidadDeMedida,
            presentacion: this.itemDto()!.presentacion ?? 0,

            image: {
              file: null,
              url: <any> (environment.apiUrl + 'images/' + this.itemDto()!.idImagen)
            },
          })

          if (this.itemDto()!.idImagen) {
            this.isUpload = true;
          }

          // this.formulario.patchValue({
          //   nombre: this.itemDto()!.nombre,
          //   sku: this.itemDto()!.sku,
          //   alias: this.itemDto()!.alias,
          //   categoriaProducto: categoria?.value,
          //   descripcion: this.itemDto()!.descripcion,
          //   image: {
          //     file: this.itemDto()!.idImagen as string,
          //     url: 'https://tancol-backend-production.up.railway.app/api/v1/images/'+this.itemDto()!.idImagen
          //   },
          // });
        });
      }
    })
  }
  ngOnInit(): void {
    // this.categoriaProductoApiService.getAll().subscribe();
        // La lista se guarda aquí: getAllFilter no actualiza listAll del servicio.
    this.categoriaProductoApiService.getAllFilter('?enabled=true').subscribe((lista) => this.categorias.set(lista));

              this.unidadMedidaApiService.getAll().subscribe();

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
    if (this.isUpload && formValue.image?.file) {
      this.uploadFileApi.create(formValue.image?.file).subscribe({
        next: (resp) => {
          console.log(resp);
          this.saveProduct(resp.fileName);
        },
      });
    } else {
      this.saveProduct(this.itemDto()!.idImagen);
    }
  }


  saveProduct(fileName:string|null) {
    console.log(this.formulario.getRawValue());
    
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

    let request:NuestrosProductosDTO = {
        nombre: this.formulario.getRawValue().nombre ?? '',
        alias: this.formulario.getRawValue().alias ?? '',
        codigoBarras: this.formulario.getRawValue().codigoBarras?.trim() || null,
        descripcion: this.formulario.getRawValue().descripcion ?? '',
        sku: this.formulario.getRawValue().sku ?? '',
        idImagen: fileName ?? '',
        idCategoriaComercial:this.formulario.getRawValue().categoriaProducto!,
        precio:this.formulario.getRawValue().precio ?? 0,
        enabled:this.formulario.getRawValue().enabled!,
      unidadMedidaDefault:this.formulario.getRawValue().unidadMedida!,
      presentacion: this.formulario.getRawValue().presentacion ?? 0
    }

    this.productoApiService.update(request, this.itemDto()!.idProductoComercial)
      .subscribe((resp) => {
        this.display = false;
        this.saved.emit();
        this.formulario.reset();
        this.messageService.clear();
        this.messageService.add({
          key: 'top-right',
          severity: 'success',
          summary: '¡Actualización exitosa!',
          detail: 'Se ha actualizado el producto',
        });
      });
  }
  handleHide(){
    this.formulario.reset();
  }
  uploadFile($event: any){
    const file = $event.target.files[0];
    if(file){
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        this.formulario.get('image')?.setValue({
          file: file,
          url: event.target?.result as any
        });
        this.isUpload = true;
      }
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file && ['image/png', 'image/jpeg'].includes(file.type)) this.uploadFile({ target: { files: [file] } });
  }
}
