import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { Component, computed, DestroyRef, effect, EventEmitter, inject, OnInit, Output, Signal, signal, untracked } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MessageService } from 'primeng/api';
import { ProductoApiService } from '../services/producto.api.service';
import { ProductoResponseDto } from '../services/dtos/producto.response.dto';
import { ProductoUpdateDto } from '../services/dtos/producto.update.dto';
import { RegistrarCategoriaProductoComponent } from "../../categoria-producto/registrar/registrar.component";
import { SelectModel } from '@core/common/select.model';
import { CategoriaProductoApiService } from '../../categoria-producto/services/categoria-producto.api.service';
import { UploadFileApiService } from '@shared/services/upload-file.api.service';
import { UnidadMedidaService } from '../../unidades-medida/service/unidad-medida.service';
import { environment } from '../../../../../environments/environment';
import { productoStockValido } from '../services/producto-stock.validator';
import { TarjetaDetalleComponent, SeccionDetalle } from '@shared/components/tarjeta-detalle/tarjeta-detalle.component';
import { AccesoInsumoResponse, WhitelistInsumoApiService } from '../services/whitelist-insumo.api.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-editar',
    imports: [RequiredMarkerDirective, AppPrimengModule, ReactiveFormsModule, MessageErrorComponent, RegistrarCategoriaProductoComponent, TarjetaDetalleComponent],
  templateUrl: './editar.component.html',
  styleUrl: './editar.component.scss'
})
export class EditarComponent implements OnInit  {
  /** Abierto desde «Ver detalle»: solo consulta. */
  readonly soloLectura = signal(false);
  @Output() saved = new EventEmitter<void>();
  display = false;
  isUpload = false;
  productoApiService = inject(ProductoApiService);
    categoriaProductoApiService = inject(CategoriaProductoApiService);
      unidadMedidaApiService = inject (UnidadMedidaService)
    
  itemDto = signal<ProductoResponseDto | null>(null);
  fb = inject(FormBuilder);
  formulario = this.fb.group({
    nombre: ['', Validators.required],
    sku: [''],
    alias: [''],
    categoriaProducto: ['',[Validators.required]],
    descripcion: [''],
    unidadMedida:['',[Validators.required]],
    tieneVigencia: [false],
    fechaVigencia: [''],
    marca: [''],
    modelo: [''],
    stockMinimo: [null as number | null],
    stockMaximo: [null as number | null],
    notificarStockMinimo: [false],
    status: [true],
    image: [{
      file: '',
      url: ''
    },],
  });
    uploadFileApi = inject(UploadFileApiService);
  
  listaCategoriaProductoSelecccionar: Signal<SelectModel[]> = computed(() => {
      const categorias = this.categoriaProductoApiService.listAll();
      const padres = new Set(categorias.map((row) => row.idCategoriaPadre).filter(Boolean));
      if(categorias.length > 0){
        return categorias.filter((row) => row.enabled && !padres.has(row.idCategoria)).map((row) => ({
          label: row.nombre,
          value: row.idCategoria,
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

  private readonly whitelistApi = inject(WhitelistInsumoApiService);
  /** Acceso por departamento (solo en «Ver detalle»); null mientras carga, `error` si no se pudo consultar. */
  private readonly acceso = signal<{ usarWhitelist: boolean; datos: AccesoInsumoResponse } | 'error' | null>(null);
  private accesoSub: { unsubscribe(): void } | null = null;

  private cargarAcceso(idProducto: string): void {
    this.accesoSub?.unsubscribe();
    this.acceso.set(null);
    this.accesoSub = forkJoin({
      config: this.whitelistApi.getConfiguracion(),
      datos: this.whitelistApi.getAccesoInsumo(idProducto),
    }).subscribe({
      next: ({ config, datos }) => this.acceso.set({ usarWhitelist: !!config?.usarWhitelist, datos }),
      error: () => this.acceso.set('error'),
    });
  }

  /** Datos de la tarjeta de «Ver detalle». */
  readonly seccionesDetalle = computed<SeccionDetalle[]>(() => {
    const r = this.itemDto();
    if (!r) return [];
    const numero = (v?: number | null) => (v != null ? Number(v).toLocaleString('es-MX', { maximumFractionDigits: 4 }) : null);
    const unidad = r.unidadMedidaDefault;
    const categoria = r.categoria?.nombre || r.nombreCategoria;
    const padre = r.categoria?.nombreCategoriaPadre || r.nombreCategoriaPadre;
    return [
      {
        titulo: 'Información general',
        icono: 'fa-regular fa-file-lines',
        campos: [
          { etiqueta: 'Nombre', valor: r.nombre },
          { etiqueta: 'SKU', valor: r.sku },
          { etiqueta: 'Alias', valor: r.alias },
          { etiqueta: 'Unidad de medida', valor: unidad ? (unidad.alias && unidad.alias !== unidad.nombre ? `${unidad.nombre} (${unidad.alias})` : unidad.nombre) : null },
          { etiqueta: 'Categoría', valor: categoria },
          { etiqueta: 'Categoría padre', valor: padre },
          { etiqueta: 'Marca', valor: r.marca },
          { etiqueta: 'Modelo', valor: r.modelo },
          { etiqueta: 'Descripción', valor: r.descripcion, completo: true },
        ],
      },
      {
        titulo: 'Inventario',
        icono: 'fa-solid fa-boxes-stacked',
        campos: [
          { etiqueta: 'Stock mínimo', valor: numero(r.stockMinimo) },
          { etiqueta: 'Stock máximo', valor: numero(r.stockMaximo) },
          { etiqueta: 'Notificar stock bajo el mínimo', valor: r.notificarStockMinimo ? 'Sí' : 'No' },
        ],
      },
      {
        titulo: 'Vigencia',
        icono: 'fa-regular fa-calendar',
        campos: [
          { etiqueta: 'Tiene vigencia', valor: r.tieneVigencia ? 'Sí' : 'No' },
          { etiqueta: 'Fecha de vigencia', valor: r.tieneVigencia ? this.fechaCorta(r.fechaVigencia) : null },
        ],
      },
      this.seccionAcceso(),
    ];
  });

  /** Buzón 17.6: departamentos con acceso al insumo en salidas de material. */
  private seccionAcceso(): SeccionDetalle {
    const acceso = this.acceso();
    const seccion = { titulo: 'Acceso por departamento', icono: 'fa-solid fa-user-lock' };
    if (acceso === null) return { ...seccion, campos: [{ etiqueta: 'Departamentos', valor: 'Cargando…' }] };
    if (acceso === 'error') return { ...seccion, campos: [{ etiqueta: 'Departamentos', valor: 'No se pudo consultar' }] };
    if (!acceso.usarWhitelist) {
      return { ...seccion, campos: [{ etiqueta: 'Departamentos', valor: 'Lista de acceso apagada: todos los empleados pueden pedir este insumo.', completo: true }] };
    }
    const departamentos = (acceso.datos?.departamentos ?? [])
      .map((d) => {
        const todos = d.empleadosConAcceso >= d.empleadosTotales;
        return `${d.nombre} (${todos ? 'todos' : `${d.empleadosConAcceso} de ${d.empleadosTotales}`})`;
      })
      .sort((a, b) => a.localeCompare(b, 'es'));
    return { ...seccion, campos: [{ etiqueta: 'Departamentos con acceso', lista: departamentos }] };
  }

  /** «2026-12-01» → «01 dic 2026» sin desfase de zona horaria. */
  private fechaCorta(valor?: string | null): string | null {
    if (!valor) return null;
    const [y, m, d] = valor.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return valor;
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  constructor(){
    // En «Ver detalle» se consulta quién tiene acceso al insumo.
    effect(() => {
      const item = this.itemDto();
      if (this.soloLectura() && item?.idProducto) untracked(() => this.cargarAcceso(item.idProducto));
    });
    inject(DestroyRef).onDestroy(() => this.accesoSub?.unsubscribe());
    effect( ()=> {
      if(this.itemDto() !== null){
        untracked(() => {

          console.log(this.itemDto());
          console.log(this.listaCategoriaProductoSelecccionar());
          let cat = []
          let categoria = this.listaCategoriaProductoSelecccionar().find(value => {
            console.log(value.label);
            console.log(this.itemDto()?.nombreCategoria);
            return value.label === this.itemDto()?.nombreCategoria;
          });

          console.log(categoria);

          this.formulario.patchValue({
            nombre: this.itemDto()!.nombre,
            sku: this.itemDto()!.sku,
            alias: this.itemDto()!.alias,
            categoriaProducto: categoria?.value,
            descripcion: this.itemDto()!.descripcion,
            unidadMedida: this.itemDto()!?.unidadMedidaDefault?.idUnidadDeMedida,
            tieneVigencia: this.itemDto()!.tieneVigencia ?? false,
            fechaVigencia: this.itemDto()!.fechaVigencia ?? '',
            marca: this.itemDto()!.marca ?? '',
            modelo: this.itemDto()!.modelo ?? '',
            stockMinimo: this.itemDto()!.stockMinimo ?? null,
            stockMaximo: this.itemDto()!.stockMaximo ?? null,
            notificarStockMinimo: this.itemDto()!.notificarStockMinimo ?? false,
            status: this.itemDto()!.enabled,
            image: {
              file: this.itemDto()!.idImagen as string,
              url: this.itemDto()!.idImagen ? `${environment.apiUrl}images/${this.itemDto()!.idImagen}` : ''
            },
          });
        });
      }
    })
  }
  ngOnInit(): void {
    this.categoriaProductoApiService.getAll().subscribe();
        this.unidadMedidaApiService.getAll().subscribe();

  }

  get puedeGuardar(): boolean {
    const value = this.formulario.getRawValue();
    return this.formulario.valid && (!value.tieneVigencia || !!value.fechaVigencia) &&
      productoStockValido(value);
  }
  get stockMaximoInvalido(): boolean {
    const { stockMinimo, stockMaximo } = this.formulario.getRawValue();
    return stockMinimo != null && stockMaximo != null && stockMaximo < stockMinimo;
  }

  submit() {
    if (!this.puedeGuardar) {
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
    if (this.isUpload) {
      this.uploadFileApi.create(formValue.image?.file).subscribe({
        next: (resp) => {
          console.log(resp);
          this.saveProduct(resp.fileName);
        },
      });
    } else {
      this.saveProduct(this.formulario?.getRawValue()?.image?.file as string);
    }
  }


  saveProduct(fileName:string|null) {
    if (!this.puedeGuardar) return;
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

    const request: Partial<ProductoUpdateDto> = {
        nombre: this.formulario.getRawValue().nombre ?? '',
        alias: this.formulario.getRawValue().alias ?? '',
        descripcion: this.formulario.getRawValue().descripcion ?? '',
        sku: this.formulario.getRawValue().sku ?? '',
        idImagen: fileName,
        categoriaProductoId:  this.formulario.getRawValue().categoriaProducto!,
                unidadMedidaDefault:this.formulario.getRawValue().unidadMedida!,
                ...(this.formulario.getRawValue().tieneVigencia ? {
                  tieneVigencia: true,
                  fechaVigencia: this.formulario.getRawValue().fechaVigencia!,
                } : { tieneVigencia: false }),
                marca: this.formulario.getRawValue().marca ?? '',
                modelo: this.formulario.getRawValue().modelo ?? '',
                stockMinimo: this.formulario.getRawValue().stockMinimo,
                stockMaximo: this.formulario.getRawValue().stockMaximo,
                notificarStockMinimo: this.formulario.getRawValue().notificarStockMinimo ?? false,
                status: this.formulario.getRawValue().status ?? true,
      };
    this.productoApiService.update(request, this.itemDto()!.idProducto)
      .subscribe({
        next: () => {
          this.display = false;
          this.saved.emit();
          this.formulario.reset();
          this.messageService.clear();
          this.messageService.add({
            key: 'top-right',
            severity: 'success',
            summary: '¡Actualización exitosa!',
            detail: 'Se ha actualizado el insumo correctamente.',
          });
        },
        error: (error) => {
          const body = error?.error;
          const detail = error?.message || (typeof body === 'string' ? body : null) || body?.message || Object.values(body || {}).find((value) => typeof value === 'string') || 'No se pudo actualizar el insumo.';
          this.messageService.add({ key: 'center', severity: error?.status === 409 ? 'warn' : 'error', summary: 'No se pudo actualizar', detail: String(detail) });
        },
      });
  }
  handleHide(){
    this.formulario.reset();
    this.isUpload = false;
  }
  uploadFile(event: Event){
    const file = (event.target as HTMLInputElement).files?.[0];
    if(file){
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        this.formulario.get('image')?.setValue({
          file: file,
          url: event.target?.result as any
        } as any);
        this.isUpload = true;
      }
    }
  }

  onDragOver(event: DragEvent) { event.preventDefault(); }

  onDrop(event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.setImage(file);
  }

  private setImage(file: File) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      this.formulario.get('image')?.setValue({ file, url: event.target?.result as string } as any);
      this.isUpload = true;
    };
  }
}
