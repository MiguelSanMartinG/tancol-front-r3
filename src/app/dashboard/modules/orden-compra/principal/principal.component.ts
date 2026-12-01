import { Component, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { DialogEliminarTodoComponent } from '@shared/components/dialog-eliminar-todo/dialog-eliminar-todo.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import {
  BadgeEstatusOrdenComponent,
  etiquetaEstatusOrden,
} from '@shared/components/badge-estatus-orden/badge-estatus-orden.component';
import {
  BadgePrioridadOrdenComponent,
  etiquetaPrioridadOrden,
} from '@shared/components/badge-prioridad-orden/badge-prioridad-orden.component';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import { FormartNumberPipe } from '@shared/pipes/formart-number.pipe';
import { DateTimeFormatService } from '@shared/services/date-time-format.service';
import { ExcelExportService, ExportColumn } from '@shared/services/excel.export.service';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { MessageService } from 'primeng/api';
import { forkJoin } from 'rxjs';
import { EliminarComponent } from '../../almacen/eliminar/eliminar.component';
import { OrdenCompraApiService } from '../services/orden-compra.api.service';
import { OrdenResponseDto } from '../services/dtos/orden-compra.response.dto';

const PRIORIDAD = [
  { value: 'ALTA', label: 'Alta' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'BAJA', label: 'Baja' },
];

const ESTATUS_FACTURA = [
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'FACTURADO', label: 'Facturado' },
  { value: 'COMPLETADA', label: 'Completada' },
];

/** Una fila del Excel: las mismas columnas visibles de la tabla, en el mismo orden. */
interface OrdenCompraExportRow {
  folio: string;
  proveedor: string;
  folioExterno: string;
  totalOrden: number;
  prioridad: string;
  fechaSolicitud: string;
  fechaModificacion: string;
  estatusFactura: string;
  fechaFacturacion: string;
}

@Component({
  selector: 'app-principal',
  imports: [
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    EliminarComponent,
    DialogEliminarTodoComponent,
    DatetimePipe,
    FormartNumberPipe,
    BadgeEstatusOrdenComponent,
    BadgePrioridadOrdenComponent,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly solicitudCompraApiService = inject(OrdenCompraApiService);
  private readonly messageService = inject(MessageService);
  private readonly dateTimeFormat = inject(DateTimeFormatService);
  readonly page = new CatalogTableState<OrdenResponseDto>((query) => this.solicitudCompraApiService.getPage(query));
  readonly selectedIds = signal<string[]>([]);
  readonly exportando = signal(false);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  readonly columns: NativeColumn<OrdenResponseDto>[] = [
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'seleccion', label: '', width: 48, minWidth: 44, sortable: false, tooltip: false, pinnable: false, align: 'center' },
    { id: 'folio', label: 'Solicitud', field: 'folio', width: 140, filter: { type: 'text' }, align: 'left' },
    { id: 'proveedor', label: 'Proveedor', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'folioExterno', label: 'Folio externo', field: 'folioExterno', width: 160, filter: { type: 'text' }, align: 'left' },
    { id: 'totalOrden', label: 'Total', field: 'totalOrden', width: 130, filter: { type: 'number' }, align: 'left' },
    { id: 'prioridad', label: 'Prioridad', width: 140, filter: { type: 'select', options: PRIORIDAD }, align: 'left' },
    { id: 'fechaSolicitud', label: 'Solicitado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'fechaModificacion', label: 'Modificado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'estatusFactura', label: 'Estatus factura', width: 160, filter: { type: 'select', options: ESTATUS_FACTURA }, align: 'left' },
    { id: 'fechaFacturacion', label: 'Facturado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 230, minWidth: 210, sortable: false, tooltip: false, align: 'center' },
  ];

  acciones = [
    { label: 'Facturar', value: 'facturar' },
    { label: 'Recepción del producto', value: 'recepcion' },
    { label: 'Cancelar', value: 'cancelar' },
  ];

  ngOnInit(): void {
    this.page.resetAndLoad();
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  isSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  toggle(id: string, checked: boolean): void {
    this.selectedIds.update((ids) =>
      checked ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((item) => item !== id)
    );
  }

  /** La tabla ya no carga todo: al pulsar Exportar se pide la lista completa y luego se exporta. */
  exportar(): void {
    if (this.exportando()) return;
    this.exportando.set(true);
    this.solicitudCompraApiService.getAll().subscribe({
      next: (lista) => {
        this.exportando.set(false);
        this.exportarFilas((lista ?? []) as unknown as OrdenResponseDto[]);
      },
      error: () => this.exportando.set(false),
    });
  }

  /** Mismos valores que pintan las celdas de la tabla; el total va como número. */
  private exportarFilas(lista: OrdenResponseDto[]): void {
    const rows: OrdenCompraExportRow[] = lista.map((row: any) => ({
      folio: row.folio ?? '',
      proveedor: row.proveedor?.nombreComercial ?? '',
      folioExterno: row.folioExterno ?? '',
      totalOrden: Number(row.totalOrden ?? 0),
      prioridad: etiquetaPrioridadOrden(row.prioridad),
      fechaSolicitud: this.dateTimeFormat.format(row.createdAt),
      fechaModificacion: this.dateTimeFormat.format(row.updatedAt),
      estatusFactura: etiquetaEstatusOrden(row.estatusFactura),
      fechaFacturacion: this.dateTimeFormat.format(row.fechaFacturacion),
    }));
    const columns: ExportColumn<OrdenCompraExportRow>[] = [
      { header: 'Solicitud', key: 'folio', width: 18 },
      { header: 'Proveedor', key: 'proveedor', width: 30 },
      { header: 'Folio externo', key: 'folioExterno', width: 20 },
      { header: 'Total', key: 'totalOrden', width: 16 },
      { header: 'Prioridad', key: 'prioridad', width: 14 },
      { header: 'Solicitado', key: 'fechaSolicitud', width: 22 },
      { header: 'Modificado', key: 'fechaModificacion', width: 22 },
      { header: 'Estatus factura', key: 'estatusFactura', width: 18 },
      { header: 'Facturado', key: 'fechaFacturacion', width: 22 },
    ];
    ExcelExportService.exportAsExcelFile(rows, columns, 'Ordenes de compra');
  }

  deleteAll(): void {
    const ids = this.selectedIds();
    this.selectedIds.set([]);
    if (!ids.length) {
      return;
    }
    forkJoin(ids.map((id) => this.solicitudCompraApiService.delete(id))).subscribe({
      next: () => this.page.resetAndLoad(),
      error: () => this.page.resetAndLoad(),
    });
  }

  ejecutarAccion(item: OrdenResponseDto, accionKey: string): void {
    const accion = this.accionesMap[accionKey];
    if (accion) {
      accion(item);
    }
  }

  private accionesMap: { [key: string]: (item: OrdenResponseDto) => void } = {
    facturar: (item) => this.facturar(item),
    cancelar: (item) => this.cancelar(item),
    recepcion: (item) => this.recepcion(item),
  };

  private facturar(item: OrdenResponseDto): void {
    this.router.navigate(['../actualizar-orden-compra', item.idSolicitud], { relativeTo: this.route });
  }

  private cancelar(item: OrdenResponseDto): void {
    this.solicitudCompraApiService.actualizarEstado(item.idSolicitud, 'CANCELADA').subscribe(() => {
      this.messageService.add({
        key: 'center',
        severity: 'success',
        summary: 'Orden cancelada',
        detail: `La orden ${item.folio} se canceló.`,
      });
      this.page.resetAndLoad();
    });
  }

  // Los errores (por ejemplo, una orden que ya está en recepción) los muestra el aviso global de error.
  private recepcion(item: OrdenResponseDto): void {
    this.solicitudCompraApiService.pasarRecepcion(item.idSolicitud).subscribe({
      next: () => {
        this.messageService.add({
          key: 'center',
          severity: 'success',
          summary: 'Enviada a recepción',
          detail: `La orden ${item.folio} se envió a Recepción de compra.`,
        });
        this.page.resetAndLoad();
      },
      error: () => this.page.resetAndLoad(),
    });
  }
}
