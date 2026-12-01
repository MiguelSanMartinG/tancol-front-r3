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
import { DateTimeFormatService } from '@shared/services/date-time-format.service';
import { ExcelExportService, ExportColumn } from '@shared/services/excel.export.service';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { forkJoin } from 'rxjs';
import { EliminarComponent } from '../../almacen/eliminar/eliminar.component';
import { OrdenCompraApiService } from '../../orden-compra/services/orden-compra.api.service';
import { OrderReciboService } from '../service/order-recibo/order-recibo.service';
import { OrdenReciboResponse } from '../service/dto/order-recibo.response';

const PRIORIDAD = [
  { value: 'ALTA', label: 'Alta' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'BAJA', label: 'Baja' },
];

const ESTATUS_RECIBO = [
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'RECIBIDA', label: 'Recibida' },
  { value: 'CANCELADA', label: 'Cancelada' },
];

/** Una fila del Excel: las mismas columnas visibles de la tabla, en el mismo orden. */
interface RecepcionCompraExportRow {
  folio: string;
  proveedor: string;
  partidas: number;
  prioridad: string;
  fechaSolicitud: string;
  fechaRecibo: string;
  recepcionEstatus: string;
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
  readonly orderReciboService = inject(OrderReciboService);
  private readonly dateTimeFormat = inject(DateTimeFormatService);
  readonly page = new CatalogTableState<OrdenReciboResponse>((query) => this.orderReciboService.getPage(query));
  readonly selectedIds = signal<string[]>([]);
  readonly exportando = signal(false);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  readonly columns: NativeColumn<OrdenReciboResponse>[] = [
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'seleccion', label: '', width: 48, minWidth: 44, sortable: false, tooltip: false, pinnable: false, align: 'center' },
    { id: 'folio', label: 'Solicitud', field: 'folio', width: 150, filter: { type: 'text' }, align: 'left' },
    { id: 'proveedor', label: 'Proveedor', width: 220, filter: { type: 'text' }, align: 'left' },
    { id: 'partidas', label: 'Total partidas', width: 140, sortable: false, tooltip: false, align: 'left' },
    { id: 'prioridad', label: 'Prioridad', width: 140, filter: { type: 'select', options: PRIORIDAD }, align: 'left' },
    { id: 'fechaSolicitud', label: 'Solicitado el', width: 180, filter: { type: 'date' }, align: 'left' },
    { id: 'fechaRecibo', label: 'Recibido el', width: 180, filter: { type: 'date' }, align: 'left' },
    { id: 'recepcionEstatus', label: 'Estatus', width: 150, filter: { type: 'select', options: ESTATUS_RECIBO }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 220, minWidth: 196, sortable: false, tooltip: false, align: 'center' },
  ];

  acciones = [{ label: 'Dar entrada', value: 'darentrada' }];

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
    this.orderReciboService.getAll().subscribe({
      next: (lista) => {
        this.exportando.set(false);
        this.exportarFilas((lista ?? []) as unknown as OrdenReciboResponse[]);
      },
      error: () => this.exportando.set(false),
    });
  }

  /** Mismos valores que pintan las celdas de la tabla. */
  private exportarFilas(lista: OrdenReciboResponse[]): void {
    const rows: RecepcionCompraExportRow[] = lista.map((row: any) => ({
      folio: row.folio ?? '',
      proveedor: row.proveedor?.nombreComercial ?? '',
      partidas: row.partidas?.length ?? 0,
      prioridad: etiquetaPrioridadOrden(row.prioridad),
      fechaSolicitud: this.dateTimeFormat.format(row.fechaCreacionSolicitud),
      fechaRecibo: this.dateTimeFormat.format(row.fechaRecibo),
      recepcionEstatus: etiquetaEstatusOrden(row.recepcionEstatus),
    }));
    const columns: ExportColumn<RecepcionCompraExportRow>[] = [
      { header: 'Solicitud', key: 'folio', width: 18 },
      { header: 'Proveedor', key: 'proveedor', width: 30 },
      { header: 'Total partidas', key: 'partidas', width: 16 },
      { header: 'Prioridad', key: 'prioridad', width: 14 },
      { header: 'Solicitado el', key: 'fechaSolicitud', width: 22 },
      { header: 'Recibido el', key: 'fechaRecibo', width: 22 },
      { header: 'Estatus', key: 'recepcionEstatus', width: 16 },
    ];
    ExcelExportService.exportAsExcelFile(rows, columns, 'Recepciones de compra');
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

  ejecutarAccion(item: OrdenReciboResponse, accionKey: string): void {
    if (accionKey === 'darentrada') {
      this.router.navigate(['../recepcion-orden-compra', item.idSolicitud], { relativeTo: this.route });
    }
  }
}
