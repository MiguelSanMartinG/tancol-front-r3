import { cargarTodasLasPaginas } from '@shared/ui/native-table';
import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { MasAccionesComponent, ACCION_PELIGRO } from '@shared/components/mas-acciones/mas-acciones.component';
import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ClienteApiService, HistorialPrecioCliente } from '../services/cliente.service';
import { TipoClienteApiService } from '../../tipo-cliente/services/tipo-cliente.api.service';
import { ClienteResponse, clientePorCompletar } from '../services/cliente.response';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { ImportFileComponent } from '../../../../shared/components/import-file/import-file.component';
import { CatalogoService } from '@shared/services/catalogo.service';
import { TipoClienteDto } from '../../tipo-cliente/services/tipo-cliente-dto';
import { TipoClienteResponse } from '../../tipo-cliente/services/tipo-cliente-response';
import { DateTimeFormatService } from '@shared/services/date-time-format.service';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import { RutasApiService } from '../../rutas/services/rutas-api.service';
import { ImportacionLote } from '@shared/components/import-file/import-file.component';
import { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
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
  templateUrl: './principal.component.html',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, MasAccionesComponent, 
    CommonModule,
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    EliminarComponent,
    ImportFileComponent,
    DatetimePipe,
    NativeTableComponent,
    TcNativeTableCellDirective,
    TcNativeTableHeaderDirective,
    TcNativeTableEmptyDirective,
  ],
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private readonly fetchCtrl = new PageFetchController();
  private readonly loadedPages = new Set<number>();
  private loadGen = 0;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  update = false;
  clienteService = inject(ClienteApiService)
  catalogoService = inject(CatalogoService)
  tipoClienteApiService = inject(TipoClienteApiService);
  rutasApiService = inject(RutasApiService);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent) nativeTable?: NativeTableComponent;
  @ViewChild('importFile') importFile!: ImportFileComponent;

  readonly rows = signal<(ClienteResponse & { placeholder?: boolean })[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly pageSize = signal(50);
  readonly sort = signal<NativeSort | null>(null);
  readonly filters = signal<NativeFilters>({});
  readonly selectedIndex = signal(-1);
  readonly tipoOptions = signal<{ value: string; label: string }[]>([]);
  searchDraft = '';

  private readonly apiSeleccion = inject(ClienteApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<ClienteResponse>({
    clave: (f) => f.id,
    etiqueta: (f) => f.nombreComercial,
    detalle: (f) => f.noCliente != null ? 'No. ' + f.noCliente : '',
    eliminar: (f) => this.apiSeleccion.delete(f.id),
    cargarTodos: () => {
      const consulta = { search: this.searchDraft.trim(), filters: this.filters(), sort: this.sort() };
      return cargarTodasLasPaginas((page, pageSize) => this.clienteService.getPage({ ...consulta, page, pageSize }));
    },
    total: () => this.total(),
  });

  readonly columns = computed<NativeColumn<ClienteResponse>[]>(() => [
    COLUMNA_SELECCION,
    { id: 'noCliente', label: 'Número de cliente', field: 'noCliente', width: 110, minWidth: 88, filter: { type: 'text' }, align: 'left' },
    { id: 'nombreComercial', label: 'Nombre comercial', field: 'nombreComercial', width: 220, filter: { type: 'text' }, align: 'left' },
    { id: 'razonSocial', label: 'Razón social', width: 220, sortKey: 'razonSocial', filter: { type: 'text' }, align: 'left' },
    {
      id: 'idTipoDeCliente',
      label: 'Tipo de cliente',
      width: 170,
      sortKey: 'nombreTipoCliente',
      filter: { type: 'select', options: this.tipoOptions() },
      align: 'left',
    },
    { id: 'telefono', label: 'Teléfono', field: 'telefono', width: 140, filter: { type: 'text' }, align: 'left' },
    { id: 'fechaAlta', label: 'Antigüedad', field: 'fechaAlta', width: 140, filter: { type: 'date' }, align: 'left' },
    { id: 'createdAt', label: 'Creado', field: 'createdAt', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', field: 'updatedAt', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 210, minWidth: 196, sortable: false, tooltip: false, align: 'center' },
  ]);
  historialPreciosVisible = false;
  loadingHistorialPrecios = false;
  historialPreciosError = false;
  clienteHistorialPrecios = '';
  historialPrecios: HistorialPrecioCliente[] = [];
  tableList:TableListCliente[] = []
  listaSeleccionada: any[] = [];
  globalFields: string[] = [];
configurationImport = {
  service:null,
  // Botón «Descargar plantilla» en el paso 1 de Importar.
  plantilla: { titulo: 'Clientes' },
  // Importación por lotes: miles de clientes sin una llamada por fila.
  lote: {
    llave: 'nombreComercial',
    permiteActualizar: true,
    existentes: (nombres: string[]) => this.clienteService.importacionExistentes(nombres),
    importar: (lote: any) => this.clienteService.importar(lote),
  } as ImportacionLote,
  properties: [
    {
      nameProperty: 'nombreComercial',
      label: 'Nombre comercial',
      aliases: ['Nombre', 'Cliente', 'Nombre del cliente'],
      column: '',
      unique: true,
      id: false,
      required: true,
      type: 'text',
    },
    {
      nameProperty: 'tipoPago',
      label: 'Tipo de pago',
      aliases: ['Forma de pago', 'Condición de pago', 'Pago'],
      column: '',
      unique: false,
      id: false,
      required: true,
      type: 'enum',
      enumValues: ['CONTADO', 'CREDITO'], // Agrega aquí tus opciones válidas
    },
    {
      nameProperty: 'fechaAlta',
      label: 'Fecha alta',
      aliases: ['Fecha de alta', 'Alta', 'Fecha'],
      column: '',
      unique: false,
      id: false,
      required: true,
      type: 'date',
    },
    {
      nameProperty: 'idTipoDeCliente',
      label: 'Tipo cliente',
      aliases: ['Tipo de cliente', 'Tipo'],
      column: '',
      id: true,
      unique: false,
      serviceName: 'tipoClienteApiService',
      catalogo: 'Tipos de cliente',
      query: '?nombre=',
      required: true,
      type: 'catalog',
  catalogValues: [],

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
      nameProperty: 'diasDeCredito',
      label: 'Días de crédito',
      aliases: ['Dias credito', 'Crédito (días)'],
      ayuda: 'Obligatorio cuando el tipo de pago es CREDITO (mínimo 1).',
      column: '',
      required: false,
      id: false,
      type: 'number',
    },
    {
      nameProperty: 'razonSocial',
      label: 'Razón social',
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
      label: 'Tipo contribuyente',
      column: '',
      required: false,
      id: false,
      type: 'enum',
      enumValues: ['FISICA', 'MORAL'],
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
      ayuda: '5 dígitos.',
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
      column: '',
      required: false,
      id: false,
      type: 'text',
       parentProperty: 'informacionFiscal'
    },
    {
      nameProperty: 'idRuta',
      label: 'Ruta',
      aliases: ['Ruta asociada', 'Ruta de reparto'],
      column: '',
      required: false,
      id: false,
      serviceName: 'rutas',
      catalogo: 'Rutas',
      type: 'catalog',
      catalogValues: [] as { label: string; value: string }[],
    },
    {
      nameProperty: 'comentario',
      label: 'Comentario',
      aliases: ['Comentarios', 'Observaciones', 'Notas'],
      column: '',
      required: false,
      id: false,
      type: 'text',
    }
  ],
  columns: [
    { header: 'Número de cliente', key: 'noCliente', width: 15 },
    { header: 'Nombre comercial', key: 'nombreComercial', width: 25 },
    { header: 'Razón social', key: 'razonSocial', width: 25 },
    { header: 'Tipo de cliente', key: 'tipoClienteNombre', width: 20 },
    { header: 'Tipo de pago', key: 'tipoPago', width: 15 },
    { header: 'Días de crédito', key: 'diasDeCredito', width: 15 },
    { header: 'Correo', key: 'correo', width: 25 },
    { header: 'Teléfono', key: 'telefono', width: 15 },
    { header: 'Fecha alta', key: 'fechaAltaStr', width: 15 },
    { header: 'RFC', key: 'rfc', width: 18 },
    { header: 'Código postal', key: 'codigoPostal', width: 15 },
    { header: 'Creado', key: 'createdAtStr', width: 20 },
    { header: 'Actualizado', key: 'updatedAtStr', width: 20 },
  ],
  titleDownload: 'clientes',
};

catalogosCliente: { [catalogo: string]: any[] } = {
  tipoCliente: [],
  condicionesPago: []
};





    tipoClienteCatalogo: any[] = [];
  condicionesPagoCatalogo: any[] = [];
catalogoClienteService:any


  constructor(
    private router:Router,
    private route: ActivatedRoute,
    private dateTimeFormatService: DateTimeFormatService
  ){
    this.tipoClienteApiService.getAll().subscribe(data => {
  const catalogTipoCliente = data.map((item: any) => ({
    label: item.nombre,
    value: item.idTiposClientes
  }));
  this.tipoOptions.set(catalogTipoCliente);
  this.catalogoClienteService = {
  create: (data: TipoClienteDto) => this.tipoClienteApiService.create(data)
};

  // Asignar el catálogo en la configuración del importador
  const propiedadTipoCliente:any = this.configurationImport.properties.find(p => p.nameProperty === 'idTipoDeCliente');
  if (propiedadTipoCliente) {
    propiedadTipoCliente.catalogValues = catalogTipoCliente;
    console.log('this.configurationImport',this.configurationImport);
  }
});
  this.configurationImport.service = <any> this.clienteService
  this.rutasApiService.getAllFilter('?enabled=true').subscribe((rutas: any[]) => {
    const propiedadRuta: any = this.configurationImport.properties.find(p => p.nameProperty === 'idRuta');
    if (propiedadRuta) propiedadRuta.catalogValues = rutas.map((r) => ({ label: r.nombre, value: r.id }));
  });
  }


// abrirImportar() {
//     this.importador.abrir();
//   }

crearCatalogo = async (
  catalogo: string,
  nombre: string
): Promise<{ id: number; nombre: string }> => {
  try {
    const nuevo = await this.catalogoService
      .crearCatalogo(catalogo, { nombre })
      .toPromise();

    if (!nuevo) {
      throw new Error('Respuesta vacía al crear catálogo');
    }

    // Agrega al catálogo local dinámicamente
    if (this.catalogosCliente[catalogo]) {
      this.catalogosCliente[catalogo].push(nuevo);
    } else {
      this.catalogosCliente[catalogo] = [nuevo];
    }

    return nuevo;
  } catch (err) {
    console.error(`❌ Error al crear catálogo "${catalogo}" con valor "${nombre}"`, err);
    throw err;
  }
};


  procesarImportados(result: { ok: any[], error: any[] }) {
    console.log('Registros válidos:', result.ok);
    console.log('Errores:', result.error);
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
    this.searchTimer = setTimeout(() => this.resetAndLoad(), 300);
  }

  clearQuery(): void {
    if (this.searchTimer != null) clearTimeout(this.searchTimer);
    this.searchDraft = '';
    this.sort.set(null);
    this.filters.set({});
    this.resetAndLoad();
  }

  /** Filtro «Por completar» (Buzón 20): `filter_registroIncompleto=true`. */
  get soloPorCompletar(): boolean {
    return this.filters()['registroIncompleto'] === 'true';
  }

  alternarPorCompletar(): void {
    const filtros = { ...this.filters() };
    if (this.soloPorCompletar) delete filtros['registroIncompleto'];
    else filtros['registroIncompleto'] = 'true';
    this.onFilters(filtros);
  }

  /** Alta desde la liquidación pendiente de completar (Buzón 20). */
  readonly porCompletar = clientePorCompletar;

  texto(value: string | number | null | undefined): string {
    const text = value == null ? '' : String(value).trim();
    return text ? text : '-';
  }

  /** Antigüedad desde la fecha de alta: «N días», «N meses» o «N años» (con meses si los hay). */
  antiguedad(fechaAlta: string | Date | null | undefined): string {
    if (!fechaAlta) return '—';
    const alta = new Date(fechaAlta);
    if (Number.isNaN(alta.getTime())) return '—';
    const hoy = new Date();
    const dias = Math.max(0, Math.floor((hoy.getTime() - alta.getTime()) / 86_400_000));
    if (dias < 31) return dias === 1 ? '1 día' : `${dias} días`;
    let meses = (hoy.getFullYear() - alta.getFullYear()) * 12 + (hoy.getMonth() - alta.getMonth());
    if (hoy.getDate() < alta.getDate()) meses--;
    meses = Math.max(1, meses);
    if (meses < 12) return meses === 1 ? '1 mes' : `${meses} meses`;
    const anios = Math.floor(meses / 12);
    const resto = meses % 12;
    const txtAnios = anios === 1 ? '1 año' : `${anios} años`;
    return resto ? `${txtAnios} ${resto === 1 ? '1 mes' : `${resto} meses`}` : txtAnios;
  }

  anterior(values: string[] | null | undefined): string {
    const text = values?.[0]?.trim();
    return text ? text : '';
  }

  exportar(): void {
    this.clienteService.getAll().subscribe((rows) => {
      this.importFile.export(rows.map((row) => this.filaExportacion(row)));
    });
  }
  displayUpdate(itemDto: ClienteResponse) {
    this.router.navigate(['../actualizar/',itemDto.id], { relativeTo: this.route });

  }
  displayReadOnly(itemDto: ClienteResponse) {
    this.router.navigate(['../detalle', itemDto.id], { relativeTo: this.route });
  }
  displayDelete(itemDto: ClienteResponse) {
    this.eliminarComponent.itemDto.set({
      ...itemDto
    });
    this.eliminarComponent.display = true;
  }
  displayCreate() {
    this.router.navigate(['../crear'], { relativeTo: this.route });

  }
  products(item:any){
    this.router.navigate(['../producto/', item.id], { relativeTo: this.route });
  }

  equipos(item: any) {
    this.router.navigate(['../equipos/', item.id], { relativeTo: this.route });
  }

  /** Acciones del menú de tres puntos (Editar y Ver detalle quedan como botón). */
  readonly accionesFila = (item: ClienteResponse): MenuItem[] => [
    { label: 'Productos', icon: 'fa-solid fa-bottle-water', command: () => this.products(item) },
    { label: 'Equipos', icon: 'fa-solid fa-toolbox', command: () => this.equipos(item) },
    { label: 'Historial de precios', icon: 'pi pi-history', command: () => this.verHistorialPrecios(item) },
    { separator: true },
    { label: 'Eliminar', icon: 'fa-solid fa-trash', styleClass: ACCION_PELIGRO, command: () => this.displayDelete(item) },
  ];

  verHistorialPrecios(item: ClienteResponse): void {
    this.clienteHistorialPrecios = item.nombreComercial;
    this.historialPrecios = [];
    this.historialPreciosError = false;
    this.loadingHistorialPrecios = true;
    this.historialPreciosVisible = true;
    this.clienteService.getHistorialPrecios(item.id).subscribe({
      next: (rows) => {
        this.historialPrecios = rows ?? [];
        this.loadingHistorialPrecios = false;
      },
      error: () => {
        this.historialPreciosError = true;
        this.loadingHistorialPrecios = false;
      },
    });
  }

  goToPrecios() {
    this.router.navigate(['../precios'], { relativeTo: this.route });
  }

  deleteall(){
    this.clienteService.getAll().subscribe((rows) => {
      for (const element of rows) {
        this.clienteService.delete(element.id).subscribe({
          next:(response)=>{
            console.log(response);
          }
        })
      }
    });
  }

  private fetchPage(page: number, isReset: boolean, gen: number): void {
    const sub = this.clienteService.getPage({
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
        // Si el back falla puede responder 200 sin cuerpo: se trata como página vacía para no dejar el skeleton.
        const items = res?.items ?? [];
        const nextTotal = totalAfterChunk(start, items.length, this.pageSize(), res?.total ?? 0);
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

  private filaExportacion(row: ClienteResponse) {
    return {
      id: row.id,
      noCliente: row.noCliente,
      nombreComercial: row.nombreComercial,
      nombreComercialAnterior: row.historialNombresComerciales?.[0] || '',
      tipoPago: row.tipoPago,
      diasDeCredito: row.diasDeCredito,
      correo: row.correo,
      telefono: row.telefono,
      fechaAlta: row.fechaAlta ? new Date(row.fechaAlta) : '',
      fechaAltaStr: this.dateTimeFormatService.format(row.fechaAlta),
      razonSocial: row.informacionFiscal?.razonSocial || '',
      razonSocialAnterior: row.historialRazonesSociales?.[0] || '',
      rfc: row.informacionFiscal?.rfc || '',
      tipoContribuyente: row.informacionFiscal?.tipoContribuyente || '',
      codigoPostal: row.informacionFiscal?.codigoPostal || '',
      tipoVialidad: row.informacionFiscal?.tipoVialidad || '',
      nombreVialidad: row.informacionFiscal?.nombreVialidad || '',
      numeroExterior: row.informacionFiscal?.numeroExterior || '',
      numeroInterior: row.informacionFiscal?.numeroInterior || '',
      colonia: row.informacionFiscal?.colonia || '',
      localidad: row.informacionFiscal?.localidad || '',
      municipio: row.informacionFiscal?.municipio || '',
      entidadFederativa: row.informacionFiscal?.entidadFederativa || '',
      calle1: row.informacionFiscal?.calle1 || '',
      calle2: row.informacionFiscal?.calle2 || '',
      tipoClienteNombre: row.tipoDeCliente?.nombre || '',
      idTipoDeCliente: row.tipoDeCliente?.idTipoCliente || '',
      createdAt: row.createdAt ? new Date(row.createdAt) : '',
      updatedAt: row.updatedAt ? new Date(row.updatedAt) : (row.createdAt ? new Date(row.createdAt) : ''),
      createdAtStr: this.dateTimeFormatService.format(row.createdAt),
      updatedAtStr: this.dateTimeFormatService.format(row.updatedAt ? row.updatedAt : row.createdAt),
      comentario: row.comentario || '',
      enabled: row.enabled,
    };
  }
}

export interface TableListCliente{
  nombreComercial:string;
  razonSocial:string;
  tipoCliente:string;
  telefono:string;
  clienteDesde:string;
  creado:string;
  modificado:string;
  id:string;
}
