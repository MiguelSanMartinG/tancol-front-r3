import { cargarTodasLasPaginas } from '@shared/ui/native-table';
import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import {
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { EditarComponent } from '../editar/editar.component';
import { RegistrarProveedorComponent } from '../registrar/registrar.component';
import { ProveedorApiService } from '../services/proveedor.api.service';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import { ProveedorResponseDto } from '../services/dtos/proveedor.response.dto';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { ActivatedRoute, Router } from '@angular/router';
import { ImportFileComponent, ImportacionLote } from '@shared/components/import-file/import-file.component';
import { TipoClienteResponse } from '../../tipo-cliente/services/tipo-cliente-response';
import { TipoProveedorResponseDto } from '../../tipo-proveedor/services/dtos/tipo-proveedor.response.dto';
import { TipoProveedorApiService } from '../../tipo-proveedor/services/tipo-proveedor.api.service';
import { TipoProveedorCreateDto } from '../../tipo-proveedor/services/dtos/tipo-proveedor.create.dto';
import { CommonModule } from '@angular/common';
import {
  ensureNativeBuffer,
  NativeColumn,
  NativeFilters,
  NativeSort,
  NativeTableComponent,
  PageFetchController,
  placeNativeChunk,
  TcNativeTableCellDirective,
  TcNativeTableHeaderDirective,
  TcNativeTableEmptyDirective,
  totalAfterChunk,
  VisibleRangeChange,
} from '@shared/ui/native-table';

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, 
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    RegistrarProveedorComponent,
    EditarComponent,
    DatetimePipe,
    EliminarComponent,
    ImportFileComponent,
    CommonModule,
    NativeTableComponent,
    TcNativeTableCellDirective,
    TcNativeTableHeaderDirective,
    TcNativeTableEmptyDirective,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  update = false;
  proveedorApiService = inject(ProveedorApiService);
    tipoProveedorApiService = inject(TipoProveedorApiService);
  
  @ViewChild(RegistrarProveedorComponent) registrarComponent!: RegistrarProveedorComponent;
  @ViewChild(EditarComponent) editarComponent!: EditarComponent;
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent) nativeTable?: NativeTableComponent;
  private readonly fetchCtrl = new PageFetchController();
  private readonly loadedPages = new Set<number>();
  private loadGen = 0;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  readonly rows = signal<(ProveedorResponseDto & { placeholder?: boolean })[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly pageSize = signal(50);
  readonly sort = signal<NativeSort | null>(null);
  readonly filters = signal<NativeFilters>({});
  readonly selectedIndex = signal(-1);
  readonly tipoOptions = signal<{ value: string; label: string }[]>([]);
  searchDraft = '';
  readonly contribuyenteOptions = [
    { value: 'FISICA', label: 'Física' },
    { value: 'MORAL', label: 'Moral' },
    { value: 'SIN_OBLIGACIONES', label: 'Sin obligaciones' },
  ];
  private readonly apiSeleccion = inject(ProveedorApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<ProveedorResponseDto>({
    clave: (f) => f.idProveedor,
    etiqueta: (f) => f.nombreComercial,
    eliminar: (f) => this.apiSeleccion.delete(f.idProveedor),
    cargarTodos: () => {
      const consulta = { search: this.searchDraft.trim(), filters: this.filters(), sort: this.sort() };
      return cargarTodasLasPaginas((page, pageSize) => this.proveedorApiService.getPage({ ...consulta, page, pageSize }));
    },
    total: () => this.total(),
  });

  readonly columns = computed<NativeColumn<ProveedorResponseDto>[]>(() => [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, pinnable: true, tooltip: false, align: 'left' },
    { id: 'nombreComercial', label: 'Nombre comercial', field: 'nombreComercial', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'razonSocial', label: 'Razón social', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'rfc', label: 'RFC', width: 150, filter: { type: 'text' }, align: 'left' },
    {
      id: 'idTipoProveedor',
      label: 'Tipo de proveedor',
      width: 180,
      sortKey: 'nombreTipoProveedor',
      filter: { type: 'select', options: this.tipoOptions() },
      align: 'left',
    },
    {
      id: 'tipoContribuyente',
      label: 'Tipo de contribuyente',
      width: 190,
      filter: { type: 'select', options: this.contribuyenteOptions },
      align: 'left',
    },
    { id: 'createdAt', label: 'Creado', field: 'createdAt', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', field: 'updatedAt', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 164, sortable: false, filter: undefined, tooltip: false, align: 'center' },
  ]);
configurationImport = {
    // Botón «Descargar plantilla» en el paso 1 de Importar.
    plantilla: { titulo: 'Proveedores' },
  service:null,
  // Importación por lotes: sin una llamada por fila. La constancia fiscal no se importa.
  lote: {
    llave: 'nombreComercial',
    permiteActualizar: true,
    existentes: (nombres: string[]) => this.proveedorApiService.importacionExistentes(nombres),
    importar: (lote: any) => this.proveedorApiService.importar(lote),
  } as ImportacionLote,
  properties: [
    {
      nameProperty: 'nombreComercial',
      label: 'Nombre comercial',
      aliases: ['Nombre', 'Proveedor', 'Nombre del proveedor'],
      column: '',
      unique: true,
      id: false,
      required: true,
      type: 'text',
    },
    {
      // El servicio lo manda como idsTipoProveedor: [id].
      nameProperty: 'idTipoProveedor',
      label: 'Tipo de proveedor',
      catalogo: 'Tipos de proveedor',
      aliases: ['Tipo Proveedor', 'Tipo', 'Categoría'],
      column: '',
      id: true,
      unique: false,
      serviceName: 'tipoProveedorApiService',
      query: '?nombre=',
      required: true,
      type: 'catalog',
      catalogValues: [],
    },
    {
      nameProperty: 'condicionPago',
      label: 'Condición de pago',
      aliases: ['Tipo de pago', 'Forma de pago', 'Pago'],
      column: '',
      unique: false,
      id: false,
      required: true,
      type: 'enum',
      enumValues: ['CONTADO', 'CONTADO_FACTURA', 'CREDITO', 'VALE_EFECTIVO', 'VALE_TRANSFERENCIA', 'DONACION', 'OTRO'],
    },
    {
      nameProperty: 'diasDeCredito',
      label: 'Días de crédito',
      aliases: ['Dias credito', 'Crédito (días)', 'Dias de credito'],
      column: '',
      required: false,
      id: false,
      type: 'number',
    },
    {
      nameProperty: 'correo',
      label: 'Correo',
      aliases: ['Email', 'Correo electrónico', 'E-mail'],
      column: '',
      required: false,
      id: false,
      type: 'text',
    },
    {
      nameProperty: 'telefono',
      label: 'Teléfono',
      aliases: ['Tel', 'Celular', 'Teléfono de contacto'],
      column: '',
      required: false,
      id: false,
      type: 'text',
    },
    {
      nameProperty: 'razonSocial',
      label: 'Razón social',
      aliases: ['Razon social', 'Nombre fiscal'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'rfc',
      label: 'RFC',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'tipoContribuyente',
      label: 'Tipo de contribuyente',
      aliases: ['Tipo contribuyente', 'Contribuyente'],
      column: '',
      required: false,
      id: false,
      type: 'enum',
      enumValues: ['FISICA', 'MORAL', 'SIN_OBLIGACIONES'],
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'calle1',
      label: 'Calle 1',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'calle2',
      label: 'Calle 2',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'codigoPostal',
      label: 'Código postal',
      aliases: ['CP', 'C.P.'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'colonia',
      label: 'Colonia',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'entidadFederativa',
      label: 'Entidad federativa',
      aliases: ['Estado'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'localidad',
      label: 'Localidad',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'municipio',
      label: 'Municipio',
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'nombreVialidad',
      label: 'Nombre vialidad',
      aliases: ['Calle'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'numeroExterior',
      label: 'Número exterior',
      aliases: ['No. exterior', 'Num ext', 'Número ext'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'numeroInterior',
      label: 'Número interior',
      aliases: ['No. interior', 'Num int', 'Número int'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'tipoVialidad',
      label: 'Tipo vialidad',
      aliases: ['Tipo de vialidad'],
      column: '',
      required: false,
      id: false,
      type: 'text',
      parentProperty: 'informacionFiscal'
    }
  ],
  titleDownload: 'proveedores',
};
catalogoProveedorService:any
  constructor(
    private router: Router,
    private route: ActivatedRoute,
  ) {

      this.tipoProveedorApiService.getAll().subscribe(data =>{
        const catalogoTipoProveedor = data.map((item:any)=>({
          label:item.nombre,
          value:item.id
        }));
        this.catalogoProveedorService = {
          create: (data:TipoProveedorCreateDto) => this.tipoProveedorApiService.create(data)
        }
        this.tipoOptions.set(catalogoTipoProveedor);

  // Asignar el catálogo en la configuración del importador
  const propiedadTipoProveedor:any = this.configurationImport.properties.find(p => p.nameProperty === 'idTipoProveedor');
  if (propiedadTipoProveedor) {
    propiedadTipoProveedor.catalogValues = catalogoTipoProveedor;
    console.log('this.configurationImport',this.configurationImport);
  }





      })
  this.configurationImport.service = <any> this.proveedorApiService



    }

  ngOnInit(): void {
    this.resetAndLoad();
  }

  ngOnDestroy(): void {
    this.fetchCtrl.cancelAll();
    if (this.searchTimer != null) clearTimeout(this.searchTimer);
  }

  resetAndLoad(): void {
    this.fetchCtrl.cancelAll();
    this.loadedPages.clear();
    this.loadGen += 1;
    const gen = this.loadGen;
    this.total.set(0);
    this.rows.set([]);
    this.loading.set(true);
    this.selectedIndex.set(-1);
    this.nativeTable?.scrollToStart();
    this.fetchPage(1, true, gen);
  }

  onVisibleRange(range: VisibleRangeChange): void {
    if (this.loading()) return;
    this.fetchCtrl.retain(range.pages);
    for (const page of range.pages) {
      if (!this.loadedPages.has(page)) this.fetchPage(page, false, this.loadGen);
    }
  }

  onSort(sort: NativeSort | null): void {
    this.sort.set(sort);
    this.resetAndLoad();
  }

  onFilters(filters: NativeFilters): void {
    this.filters.set(filters);
    this.resetAndLoad();
  }

  onPageSize(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.resetAndLoad();
  }

  onSearch(value: string): void {
    this.searchDraft = value;
    if (this.searchTimer != null) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.resetAndLoad();
    }, 300);
  }

  clearQuery(): void {
    if (this.searchTimer != null) clearTimeout(this.searchTimer);
    this.searchDraft = '';
    this.sort.set(null);
    this.filters.set({});
    this.resetAndLoad();
  }

  nombresTiposProveedor(row: ProveedorResponseDto): string {
    return row.tiposProveedor?.map((tipo) => tipo.nombre).join(', ') || row.nombreTipoProveedor || '';
  }

  contribuyenteLabel(value: string | null | undefined): string {
    return this.contribuyenteOptions.find((option) => option.value === value)?.label ?? (value ?? '');
  }

  private fetchPage(page: number, isReset: boolean, gen: number): void {
    const sub = this.proveedorApiService.getPage({
      page,
      pageSize: this.pageSize(),
      search: this.searchDraft.trim(),
      filters: this.filters(),
      sort: this.sort(),
    }).subscribe({
      next: (res) => {
        if (gen !== this.loadGen) return;
        this.loadedPages.add(page);
        const start = (page - 1) * this.pageSize();
        const items = res.items ?? [];
        const nextTotal = totalAfterChunk(start, items.length, this.pageSize(), res.total);
        this.rows.update((current) => placeNativeChunk(ensureNativeBuffer(current, nextTotal), start, items));
        this.total.set(nextTotal);
        if (isReset) {
          this.nativeTable?.scrollToStart();
          this.loading.set(false);
        }
      },
      error: () => {
        if (gen !== this.loadGen) return;
        if (isReset) this.loading.set(false);
      },
    });
    this.fetchCtrl.track(page, sub);
  }



  displayUpdate(itemDto: ProveedorResponseDto) {
    this.router.navigate(['../actualizar',itemDto.idProveedor], { relativeTo: this.route });

  }
  displayDelete(itemDto: ProveedorResponseDto) {
    this.eliminarComponent.itemDto.set({
      ...itemDto
    });
    this.eliminarComponent.display = true;
  }
  displayCreate() {
    this.router.navigate(['../crear'], { relativeTo: this.route });
  }

  /** Abre el registro en modo consulta. */
  ver(itemDto: ProveedorResponseDto): void {
    this.router.navigate(['../detalle', itemDto.idProveedor], { relativeTo: this.route });
  }
}
