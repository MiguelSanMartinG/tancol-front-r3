import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { MasAccionesComponent, ACCION_PELIGRO } from '@shared/components/mas-acciones/mas-acciones.component';
import { MenuItem } from 'primeng/api';
import { Component, effect, inject, OnDestroy, OnInit, signal, untracked, ViewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import {
  CatalogTableState,
  localPageSource,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { tap } from 'rxjs';
import { EliminarRolComponent } from '../eliminar/eliminar.component';
import { RolResponseDto } from '../services/dtos/rol.response.dto';
import { PermisoIncompletoDto, RolApiService } from '../services/rol.api.service';

@Component({
  selector: 'app-rol-principal',
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, MasAccionesComponent, 
    RouterOutlet,BotonRegresarComponent, HeaderComponent, AppPrimengModule, EliminarRolComponent, ...NATIVE_TABLE_IMPORTS],
})
export class PrincipalRolComponent implements OnInit, OnDestroy {
  // ===== Reporte de permisos incompletos (Buzón 21) =====
  mostrarReporte = false;
  readonly reporte = signal<PermisoIncompletoDto[] | null>(null);
  readonly cargandoReporte = signal(false);
  readonly errorReporte = signal(false);

  abrirReporte(): void {
    this.mostrarReporte = true;
    this.cargandoReporte.set(true);
    this.errorReporte.set(false);
    this.rolApiReporte.reportePermisosIncompletos().subscribe({
      next: (filas) => {
        const orden = [...(filas ?? [])].sort((a, b) => b.empleadosActivos - a.empleadosActivos || a.rol.localeCompare(b.rol, 'es'));
        this.reporte.set(orden);
        this.cargandoReporte.set(false);
      },
      error: () => { this.reporte.set([]); this.errorReporte.set(true); this.cargandoReporte.set(false); },
    });
  }

  permisosTexto(f: PermisoIncompletoDto): string {
    return [f.canRead && 'ver', f.canWrite && 'registrar', f.canUpdate && 'editar', f.canDelete && 'eliminar'].filter(Boolean).join(', ') || 'ninguno';
  }

  private readonly rolApiReporte = inject(RolApiService);


  /** Acciones del menú de tres puntos (Editar y Ver detalle quedan como botón). */
  readonly accionesFila = (row: RolResponseDto): MenuItem[] => [
      { label: 'Permisos', icon: 'fa-solid fa-key', command: () => this.displayPermissions(row) },
      { separator: true },
      { label: 'Eliminar', icon: 'fa-solid fa-trash', styleClass: ACCION_PELIGRO, command: () => this.displayDelete(row) },
  ];
  private readonly api = inject(RolApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  @ViewChild(EliminarRolComponent) eliminarComponent!: EliminarRolComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  private readonly apiSeleccion = inject(RolApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<RolResponseDto>({
    clave: (f) => f.id,
    etiqueta: (f) => f.name,
    eliminar: (f) => this.apiSeleccion.delete(String(f.id)),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<RolResponseDto>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'name', label: 'Nombre', field: 'name', width: 320, filter: { type: 'text' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 204, minWidth: 194, sortable: false, tooltip: false, align: 'center' },
  ];

  /** Última lista recibida del servidor; si el servicio cambia `listAll` (p. ej. al eliminar), se recarga. */
  private lastList: unknown = this.api.listAll();
  private readonly source = localPageSource<RolResponseDto>(
    () => this.api.getAll().pipe(tap((list) => (this.lastList = list))),
    this.columns,
  );
  readonly page = new CatalogTableState<RolResponseDto>(this.source.request);

  constructor() {
    effect(() => {
      const list = this.api.listAll();
      if (list !== this.lastList) untracked(() => this.reload());
    });
  }

  ngOnInit(): void {
    this.page.resetAndLoad();
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  reload(): void {
    this.source.invalidate();
    this.page.resetAndLoad();
  }

  displayCreate(): void {
    this.router.navigate(['crear'], { relativeTo: this.route });
  }

  displayUpdate(item: RolResponseDto): void {
    this.router.navigate(['actualizar', item.id], { relativeTo: this.route });
  }

  displayPermissions(item: RolResponseDto): void {
    this.router.navigate(['../permisos', item.id], { relativeTo: this.route });
  }

  displayDelete(item: RolResponseDto): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  /** Abre el registro en modo consulta. */
  ver(item: RolResponseDto): void {
    this.router.navigate(['ver', item.id], { relativeTo: this.route });
  }
}
