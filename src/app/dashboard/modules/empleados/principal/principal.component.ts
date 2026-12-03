import { PermisosModuloService } from '@app/core/services/permisos-modulo.service';
import { MessageService } from 'primeng/api';
import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { MasAccionesComponent, ACCION_PELIGRO } from '@shared/components/mas-acciones/mas-acciones.component';
import { MenuItem } from 'primeng/api';
import { MiniaturaComponent } from '@shared/components/miniatura/miniatura.component';
import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { StatusBinaryReadOnlyComponent } from '@shared/components/status-binary-read-only/status-binary-read-only.component';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { MetaVentaApiService } from '../../metas-ventas/services/meta-venta.api.service';
import { MetaVentaRevision } from '../../metas-ventas/services/meta-venta.model';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { EmpleadoApiService } from '../services/empleado.api.service';
import { EmpleadoResponseDto, getEmpleadoNombreCompleto } from '../services/dtos/empleado.response';
import { etiquetaTipoContratacion, requiereVigencia } from '../services/dtos/empleado.create.dto';
import { parsearFechaApi } from '../form/datos-laborales';

/** Días de anticipación con los que la vigencia se marca "por vencer" (igual que el aviso del back). */
const DIAS_AVISO_VIGENCIA = 2;
const MS_DIA = 24 * 60 * 60 * 1000;

export type EstadoVigencia = 'vencida' | 'por-vencer' | 'vigente';

const ESTADO = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
];

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, MasAccionesComponent, MiniaturaComponent, 
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    DatetimePipe,
    StatusBinaryReadOnlyComponent,
    EliminarComponent,
    CommonModule,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {

  /** Acciones del menú de tres puntos (Editar y Ver detalle quedan como botón). */
  /** Lo que el rol puede hacer en Empleados (ver, crear, editar, eliminar). */
  readonly permisos = inject(PermisosModuloService).de('empleados');
  private readonly messageService = inject(MessageService);

  readonly accionesFila = (row: EmpleadoResponseDto): MenuItem[] => [
      { label: 'Metas de venta', icon: 'fa-solid fa-bullseye', command: () => this.displayMetas(row), visible: this.permisos.editar },
      { label: 'Tolerancia de producto roto', icon: 'fa-solid fa-wine-bottle', command: () => this.displayProductoRoto(row), visible: this.permisos.editar },
      { separator: true, visible: this.permisos.editar && this.permisos.eliminar },
      { label: 'Eliminar', icon: 'fa-solid fa-trash', styleClass: ACCION_PELIGRO, command: () => this.displayDelete(row), visible: this.permisos.eliminar },
  ];
  private readonly api = inject(EmpleadoApiService);
  private readonly metasApi = inject(MetaVentaApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly page = new CatalogTableState<EmpleadoResponseDto>((query) => this.api.getPage(query));
  readonly revisionMetas = signal<MetaVentaRevision | null>(null);
  dialogRevisionVisible = false;
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<EmpleadoResponseDto>({
    clave: (f) => f.idEmpleado,
    etiqueta: (f) => [f.nombre, f.apellidoPaterno, f.apellidoMaterno].filter(Boolean).join(' '),
    eliminar: (f) => this.eliminarComponent.desactivar(f.idEmpleado),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<EmpleadoResponseDto>[] = [
    // Sin permiso de eliminar no hay selección múltiple.
    ...(this.permisos.eliminar ? [COLUMNA_SELECCION] : []),
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'foto', label: 'Foto', width: 76, minWidth: 64, sortable: false, tooltip: false, align: 'center' },
    { id: 'nombreCompleto', label: 'Nombre completo', width: 240, filter: { type: 'text' }, align: 'left' },
    { id: 'tipoEmpleado', label: 'Tipo de empleado', width: 180, filter: { type: 'text' }, align: 'left' },
    { id: 'departamento', label: 'Departamento', width: 180, filter: { type: 'text' }, align: 'left' },
    { id: 'role', label: 'Rol', width: 150, filter: { type: 'text' }, align: 'left' },
    { id: 'tipoContratacion', label: 'Contratación', width: 130, minWidth: 110, sortable: false, filter: undefined, align: 'left' },
    { id: 'fechaVigencia', label: 'Vigencia', width: 120, minWidth: 104, sortable: false, filter: undefined, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, minWidth: 156, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, minWidth: 156, filter: { type: 'date' }, align: 'left' },
    { id: 'enabled', label: 'Estado', width: 120, minWidth: 104, filter: { type: 'select', options: ESTADO }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 254, minWidth: 240, sortable: false, tooltip: false, align: 'center' },
  ];

  ngOnInit(): void {
    this.page.resetAndLoad();
    // Llegó aquí porque intentó registrar o editar sin permiso (lo manda el guard de permisos).
    const sinPermiso = history.state?.sinPermiso;
    if (sinPermiso) {
      this.messageService.add({
        key: 'top-right',
        severity: 'warn',
        summary: 'Sin permiso',
        detail: sinPermiso === 'crear' ? 'Tu rol no tiene permiso para registrar empleados.' : 'Tu rol no tiene permiso para editar empleados.',
      });
    }
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  nombre(row: EmpleadoResponseDto): string {
    return getEmpleadoNombreCompleto(row);
  }

  contratacion(row: EmpleadoResponseDto): string {
    return etiquetaTipoContratacion(row.tipoContratacion);
  }

  /** Vigencia 'dd/MM/yyyy'; vacía si no aplica (De planta o sin fecha). */
  vigencia(row: EmpleadoResponseDto): string {
    const fecha = this.fechaVigencia(row);
    if (!fecha) return '';
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}/${fecha.getFullYear()}`;
  }

  estadoVigencia(row: EmpleadoResponseDto): EstadoVigencia | null {
    const fecha = this.fechaVigencia(row);
    if (!fecha) return null;
    const ahora = new Date();
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const dias = Math.round((fecha.getTime() - hoy.getTime()) / MS_DIA);
    if (dias < 0) return 'vencida';
    if (dias <= DIAS_AVISO_VIGENCIA) return 'por-vencer';
    return 'vigente';
  }

  private fechaVigencia(row: EmpleadoResponseDto): Date | null {
    if (!requiereVigencia(row.tipoContratacion)) return null;
    return parsearFechaApi(row.fechaVigencia);
  }

  displayCreate(): void {
    this.router.navigate(['../crear'], { relativeTo: this.route });
  }

  displayUpdate(item: EmpleadoResponseDto): void {
    this.router.navigate(['../actualizar', item.idEmpleado], { relativeTo: this.route });
  }

  displayDelete(item: EmpleadoResponseDto): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  displayMetas(item: EmpleadoResponseDto): void {
    this.router.navigate(['../metas-ventas', item.idEmpleado], { relativeTo: this.route });
  }

  displayProductoRoto(item: EmpleadoResponseDto): void {
    this.router.navigate(['../producto-roto', item.idEmpleado], { relativeTo: this.route });
  }

  revisarMetas(): void {
    this.metasApi.revisar().subscribe((resultado) => {
      this.revisionMetas.set(resultado);
      this.dialogRevisionVisible = true;
    });
  }

  /** Abre el registro en modo consulta. */
  ver(item: EmpleadoResponseDto): void {
    this.router.navigate(['../detalle', item.idEmpleado], { relativeTo: this.route });
  }
}
