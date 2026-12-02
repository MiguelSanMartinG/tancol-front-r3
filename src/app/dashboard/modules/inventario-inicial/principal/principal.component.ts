import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { Component, effect, inject, OnDestroy, OnInit, untracked, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ImportacionLote, ImportFileComponent } from '@shared/components/import-file/import-file.component';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import { DateTimeFormatService } from '@shared/services/date-time-format.service';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { tap } from 'rxjs';
import { AlmacenApiService } from '../../almacen/services/almacen.api.service';
import { AlmacenCreateDto } from '../../almacen/services/dtos/almacen.create.dto';
import { AlmacenResponseDto } from '../../almacen/services/dtos/almacen.response.dto';
import { ProductoCreateDto } from '../../producto/services/dtos/producto.create.dto';
import { ProductoResponseDto } from '../../producto/services/dtos/producto.response.dto';
import { ProductoApiService } from '../../producto/services/producto.api.service';
import { ProveedorCreateDto } from '../../proveedor/services/dtos/proveedor.create.dto';
import { ProveedorResponseDto } from '../../proveedor/services/dtos/proveedor.response.dto';
import { ProveedorApiService } from '../../proveedor/services/proveedor.api.service';
import { UnidadMedidaDTO } from '../../unidades-medida/service/unidad-medida.dto';
import { UnidadMedidaResponse } from '../../unidades-medida/service/unidad-medida.response';
import { UnidadMedidaService } from '../../unidades-medida/service/unidad-medida.service';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { InventarioInicialResponse } from '../services/inventario-inicia.response';
import { InventarioInicialService } from '../services/inventario-inicial.service';

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, 
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    EliminarComponent,
    ImportFileComponent,
    DatetimePipe,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private readonly api = inject(InventarioInicialService);
  readonly almacenApiService = inject(AlmacenApiService);
  private readonly productoApiService = inject(ProductoApiService);
  private readonly unidadMedidaApiService = inject(UnidadMedidaService);
  private readonly proveedorApiService = inject(ProveedorApiService);
  private readonly dateTimeFormatService = inject(DateTimeFormatService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(ImportFileComponent) importFile?: ImportFileComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  readonly configurationImport = {
    // Botón «Descargar plantilla» en el paso 1 de Importar.
    plantilla: { titulo: 'Inventario inicial' },
    service: this.api as any,
    // Importación por lotes. La llave (almacén+producto) es compuesta: el servidor decide por fila y omite
    // el inventario que ya existe. No se ofrece «Actualizar existentes» para no pisar la existencia.
    lote: {
      permiteActualizar: false,
      importar: (lote: any) => this.api.importar(lote),
    } as ImportacionLote,
    properties: [
      {
        nameProperty: 'idAlmacen',
        label: 'Almacén',
        catalogo: 'Almacenes',
        aliases: ['Almacen', 'Bodega', 'Nombre del almacén'],
        column: '',
        id: true,
        unique: false,
        serviceName: 'AlmacenApiService',
        query: '?nombre=',
        required: true,
        type: 'catalog',
        catalogValues: [],
      },
      {
        nameProperty: 'idProducto',
        label: 'Producto',
        catalogo: 'Insumos',
        aliases: ['Nombre del producto', 'Insumo', 'Artículo', 'Articulo'],
        column: '',
        id: true,
        unique: false,
        serviceName: 'ProductoApiService',
        query: '?nombre=',
        required: true,
        type: 'catalog',
        catalogValues: [],
      },
      {
        nameProperty: 'cantidad',
        label: 'Cantidad',
        aliases: ['Existencia', 'Stock', 'Inventario inicial', 'Cantidad inicial'],
        column: '',
        unique: false,
        id: false,
        required: true,
        type: 'number',
      },
      {
        nameProperty: 'unidadDeMedida',
        label: 'Unidad de medida',
        catalogo: 'Unidades de medida',
        aliases: ['Unidad', 'UM', 'U. de medida', 'Unidades de medida'],
        column: '',
        id: true,
        unique: false,
        serviceName: 'UnidadMedidaService',
        query: '?nombre=',
        required: true,
        type: 'catalog',
        catalogValues: [],
      },
      {
        nameProperty: 'idProveedor',
        label: 'Proveedor',
        catalogo: 'Proveedores',
        aliases: ['Nombre del proveedor', 'Nombre comercial del proveedor'],
        column: '',
        id: true,
        unique: false,
        serviceName: 'proveedorApiService',
        query: '?nombre=',
        required: false,
        type: 'catalog',
        catalogValues: [],
      },
      {
        nameProperty: 'precioProveedor',
        label: 'Precio',
        aliases: ['Precio proveedor', 'Precio del proveedor', 'Precio de compra', 'Costo'],
        column: '',
        unique: false,
        id: false,
        required: false,
        type: 'number',
      },
    ],
    titleDownload: 'Inventario inicial',
    // Encabezados de la exportación; coinciden con las etiquetas para poder reimportar lo exportado.
    columns: [
      { header: 'Almacén', key: 'almacenNombre', width: 25 },
      { header: 'Producto', key: 'productoNombre', width: 30 },
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'Cantidad', key: 'cantidad', width: 12 },
      { header: 'Unidad de medida', key: 'unidadNombre', width: 18 },
      { header: 'Creado', key: 'createdAtStr', width: 20 },
      { header: 'Actualizado', key: 'updatedAtStr', width: 20 },
    ],
  };

  private readonly apiSeleccion = inject(InventarioInicialService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<InventarioInicialResponse>({
    clave: (f) => f.idInventario,
    etiqueta: (f) => f.producto?.nombre,
    detalle: (f) => f.almacen?.nombre,
    eliminar: (f) => this.apiSeleccion.delete(f.idInventario),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<InventarioInicialResponse>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'almacen', label: 'Almacén', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'producto', label: 'Producto', width: 260, filter: { type: 'text' }, align: 'left' },
    { id: 'cantidad', label: 'Cantidad', field: 'cantidad', width: 130, filter: { type: 'number' }, align: 'left' },
    { id: 'unidadesMedida', label: 'Unidad de medida', width: 170, filter: { type: 'text' }, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 100, minWidth: 90, sortable: false, tooltip: false, align: 'center' },
  ];

  /**
   * Última lista conocida del servicio; si `listAll` cambia por otra vía (p. ej. el diálogo de eliminar
   * la actualiza al borrar), se recarga la página desde el servidor.
   */
  private lastList: unknown = this.api.listAll();
  /** Paginación, filtros, búsqueda y orden en el servidor (GET inventario/page). */
  readonly page = new CatalogTableState<InventarioInicialResponse>((query) => this.api.getPage(query));
  private exportando = false;

  constructor() {
    effect(() => {
      const list = this.api.listAll();
      if (list === this.lastList) return;
      this.lastList = list;
      untracked(() => this.reload());
    });
    this.cargarCatalogosImportacion();
  }

  ngOnInit(): void {
    this.page.resetAndLoad();
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  reload(): void {
    this.page.resetAndLoad();
  }

  displayCreate(): void {
    this.router.navigate(['../crear'], { relativeTo: this.route });
  }

  displayDelete(item: InventarioInicialResponse): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  /**
   * La tabla ya no carga todo: al pulsar Exportar se pide la lista completa y se exporta con los mismos
   * campos que antes (fechas como Date y texto formateado).
   */
  exportar(): void {
    if (this.exportando) return;
    this.exportando = true;
    this.api
      .getAll()
      .pipe(tap((list) => (this.lastList = list)))
      .subscribe({
        next: (list) => {
          this.exportando = false;
          this.exportarFilas(list ?? []);
        },
        error: () => (this.exportando = false),
      });
  }

  private exportarFilas(lista: InventarioInicialResponse[]): void {
    const filas = lista.map((row) => ({
      ...row,
      almacenNombre: row.almacen?.nombre ?? '',
      productoNombre: row.producto?.nombre ?? '',
      sku: row.producto?.sku ?? '',
      unidadNombre: row.unidadesMedida?.nombre ?? '',
      createdAt: new Date(row.createdAt),
      updatedAt: row.updatedAt ? new Date(row.updatedAt) : new Date(row.createdAt),
      createdAtStr: this.dateTimeFormatService.format(row.createdAt),
      updatedAtStr: this.dateTimeFormatService.format(row.updatedAt ? row.updatedAt : row.createdAt),
    }));
    this.importFile?.export(filas);
  }

  /** Catálogos que usa el importador para resolver almacén, producto, unidad y proveedor (deben existir). */
  private cargarCatalogosImportacion(): void {
    this.almacenApiService.getAll().subscribe((data) => {
      this.asignarCatalogo(
        'idAlmacen',
        data.map((item) => ({ label: item.nombre, value: item.id })),
      );
    });
    this.productoApiService.getAll().subscribe((data) => {
      this.asignarCatalogo(
        'idProducto',
        data.map((item) => ({ label: item.nombre, value: item.idProducto })),
      );
    });
    this.unidadMedidaApiService.getAll().subscribe((data) => {
      this.asignarCatalogo(
        'unidadDeMedida',
        data.map((item) => ({ label: item.nombre, value: item.idUnidadDeMedida })),
      );
    });
    this.proveedorApiService.getAll().subscribe((data) => {
      this.asignarCatalogo(
        'idProveedor',
        data.map((item) => ({ label: item.nombreComercial, value: item.idProveedor })),
      );
    });
  }

  private asignarCatalogo(nameProperty: string, catalogValues: { label: string; value: unknown }[]): void {
    const propiedad: any = this.configurationImport.properties.find((p) => p.nameProperty === nameProperty);
    if (propiedad) {
      propiedad.catalogValues = catalogValues;
    }
  }
}
