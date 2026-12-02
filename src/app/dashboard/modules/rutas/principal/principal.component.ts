import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { MasAccionesComponent, ACCION_PELIGRO } from '@shared/components/mas-acciones/mas-acciones.component';
import { MenuItem } from 'primeng/api';
import { Component, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { StatusBinaryReadOnlyComponent } from '@shared/components/status-binary-read-only/status-binary-read-only.component';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { EmpleadoApiService } from '../../empleados/services/empleado.api.service';
import { getEmpleadoNombreCompleto } from '../../empleados/services/dtos/empleado.response';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { RutasApiService } from '../services/rutas-api.service';
import { ChoferBase, RutasResponse } from '../services/rutas.response';

const ESTADO = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
];

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, MasAccionesComponent, 
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    StatusBinaryReadOnlyComponent,
    EliminarComponent,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {

  /** Acciones del menú de tres puntos (Editar y Ver detalle quedan como botón). */
  readonly accionesFila = (row: RutasResponse): MenuItem[] => [
      { label: 'Metas de venta', icon: 'fa-solid fa-bullseye', command: () => this.displayMetas(row) },
      { separator: true },
      { label: 'Eliminar', icon: 'fa-solid fa-trash', styleClass: ACCION_PELIGRO, command: () => this.displayDelete(row) },
  ];
  private readonly api = inject(RutasApiService);
  private readonly empleadosApi = inject(EmpleadoApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly empleadosMap = signal(new Map<string, string>());
  readonly page = new CatalogTableState<RutasResponse>((query) => this.api.getPage(query));
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  private readonly apiSeleccion = inject(RutasApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<RutasResponse>({
    clave: (f) => f.id,
    etiqueta: (f) => f.nombre,
    detalle: (f) => f.numero ? 'Ruta ' + f.numero : '',
    eliminar: (f) => this.apiSeleccion.delete(f.id),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<RutasResponse>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'nombre', label: 'Nombre', field: 'nombre', width: 180, filter: { type: 'text' }, align: 'left' },
    { id: 'numero', label: 'Número', field: 'numero', width: 120, filter: { type: 'text' }, align: 'left' },
    { id: 'chofer', label: 'Chofer', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'ayudantes', label: 'Ayudantes', width: 220, sortable: false, tooltip: false, align: 'left' },
    { id: 'nota', label: 'Bloque de nota', width: 150, filter: { type: 'text' }, align: 'left' },
    { id: 'vehiculo', label: 'Vehículo', width: 160, filter: { type: 'text' }, align: 'left' },
    { id: 'producto', label: 'Producto', width: 180, filter: { type: 'text' }, align: 'left' },
    { id: 'enabled', label: 'Estado', width: 120, filter: { type: 'select', options: ESTADO }, align: 'center' },
    { id: 'acciones', label: 'Acciones', width: 209, minWidth: 198, sortable: false, tooltip: false, align: 'center' },
  ];

  ngOnInit(): void {
    this.empleadosApi.getAllFilter('?enabled=true').subscribe((resp) => {
      this.empleadosMap.set(new Map(resp.map((empleado) => [empleado.idEmpleado, getEmpleadoNombreCompleto(empleado)])));
    });
    this.page.resetAndLoad();
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  nombreEmpleado(empleado: ChoferBase | null | undefined): string {
    if (!empleado) return '-';
    return this.empleadosMap().get(empleado.idEmpleado) ?? empleado.nombre ?? '-';
  }

  ayudantes(empleados: ChoferBase[] | null | undefined): string {
    if (!empleados?.length) return 'N/A';
    const names = empleados
      .map((empleado) => this.empleadosMap().get(empleado.idEmpleado) ?? empleado.nombre ?? '')
      .filter((name) => name);
    return names.length ? names.join(', ') : 'N/A';
  }

  displayCreate(): void {
    this.router.navigate(['../crear'], { relativeTo: this.route });
  }

  displayUpdate(item: RutasResponse): void {
    this.router.navigate(['../actualizar', item.id], { relativeTo: this.route });
  }

  displayMetas(item: RutasResponse): void {
    this.router.navigate(['../metas-ventas', item.id], { relativeTo: this.route });
  }

  displayDelete(item: RutasResponse): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  /** Abre el registro en modo consulta. */
  ver(item: RutasResponse): void {
    this.router.navigate(['../detalle', item.id], { relativeTo: this.route });
  }
}
