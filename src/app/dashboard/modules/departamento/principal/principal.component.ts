import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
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
import { EliminarComponent } from '../eliminar/eliminar.component';
import { DepartamentoApiService } from '../services/departamento.api.service';
import { DepartamentoResponseDto } from '../services/dtos/departamento.response.dto';

const ESTADO = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
];

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, 
    RouterOutlet,
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    StatusBinaryReadOnlyComponent,
    EliminarComponent,
    DatetimePipe,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private readonly api = inject(DepartamentoApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly page = new CatalogTableState<DepartamentoResponseDto>((query) => this.api.getPage(query));
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  private readonly apiSeleccion = inject(DepartamentoApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<DepartamentoResponseDto>({
    clave: (f) => f.idDepartamento,
    etiqueta: (f) => f.nombre,
    detalle: (f) => f.alias,
    eliminar: (f) => this.apiSeleccion.delete(f.idDepartamento),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<DepartamentoResponseDto>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'nombre', label: 'Nombre', field: 'nombre', width: 240, filter: { type: 'text' }, align: 'left' },
    { id: 'almacenNombre', label: 'Almacén', field: 'almacenNombre', width: 200, sortable: false, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'status', label: 'Estado', width: 120, filter: { type: 'select', options: ESTADO }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 164, minWidth: 156, sortable: false, tooltip: false, align: 'center' },
  ];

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
    this.router.navigate(['crear'], { relativeTo: this.route });
  }

  displayUpdate(item: DepartamentoResponseDto): void {
    this.router.navigate(['actualizar', item.idDepartamento], { relativeTo: this.route });
  }

  displayDelete(item: DepartamentoResponseDto): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  /** Abre el registro en modo consulta. */
  ver(item: DepartamentoResponseDto): void {
    this.router.navigate(['ver', item.idDepartamento], { relativeTo: this.route });
  }
}
