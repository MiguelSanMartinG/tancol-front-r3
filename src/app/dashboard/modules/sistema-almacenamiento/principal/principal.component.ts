import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { Component, effect, inject, OnDestroy, OnInit, untracked, ViewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ImportFileComponent, ImportacionLote } from '@shared/components/import-file/import-file.component';
import { DepartamentoApiService } from '../../departamento/services/departamento.api.service';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import {
  CatalogTableState,
  localPageSource,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
  readPath,
} from '@shared/ui/native-table';
import { tap } from 'rxjs';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { SistemaAlmacenamientoResponseDto } from '../services/dtos/sistema-almacenamiento.response.dto';
import { SistemaAlmacenamientoApiService } from '../services/sistema-almacenamiento.api.service';

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, 
    RouterOutlet,
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    DatetimePipe,
    EliminarComponent,
    ImportFileComponent,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  readonly api = inject(SistemaAlmacenamientoApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly departamentoApi = inject(DepartamentoApiService);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  readonly configurationImport = {
    // Botón «Descargar plantilla» en el paso 1 de Importar.
    plantilla: { titulo: 'Sistemas de almacenamiento' },
    service: this.api as any,
    // Importación por lotes; llave: nombre (sin mayúsculas ni espacios extremos).
    lote: {
      llave: 'nombre',
      permiteActualizar: true,
      existentes: (nombres: string[]) => this.api.importacionExistentes(nombres),
      importar: (lote: any) => this.api.importar(lote),
    } as ImportacionLote,
    properties: [
      {
        nameProperty: 'nombre',
        label: 'Nombre',
        aliases: ['Sistema', 'Sistema de almacenamiento', 'Tanque'],
        column: '',
        unique: true,
        id: false,
        required: true,
        type: 'text',
      },
      { nameProperty: 'alias', label: 'Alias', aliases: ['Clave', 'Abreviatura'], column: '', id: false, required: false, type: 'text' },
      { nameProperty: 'capacidad', label: 'Capacidad', aliases: ['Capacidad (L)', 'Litros'], column: '', id: false, required: false, type: 'number' },
      {
        nameProperty: 'idDepartamento',
        label: 'Departamento',
        catalogo: 'Departamentos',
        aliases: ['Área', 'Area'],
        column: '',
        id: false,
        required: false,
        type: 'catalog',
        // Departamentos por nombre; se llena al cargarlos.
        catalogValues: [] as { label: string; value: string }[],
      },
    ],
    columns: [
      { header: 'Nombre', key: 'nombre', width: 30 },
      { header: 'Alias', key: 'alias', width: 20 },
    ],
    titleDownload: 'Sistemas de almacenamiento',
  };

  private readonly apiSeleccion = inject(SistemaAlmacenamientoApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<SistemaAlmacenamientoResponseDto>({
    clave: (f) => f.id,
    etiqueta: (f) => f.nombre,
    detalle: (f) => f.alias,
    eliminar: (f) => this.apiSeleccion.delete(f.id),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<SistemaAlmacenamientoResponseDto>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'nombre', label: 'Nombre', field: 'nombre', width: 240, filter: { type: 'text' }, align: 'left' },
    { id: 'alias', label: 'Alias', field: 'alias', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'capacidad', label: 'Capacidad', field: 'capacidad', width: 140, filter: { type: 'number' }, align: 'left' },
    { id: 'departamento', label: 'Departamento', width: 200, filter: { type: 'text' }, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 164, minWidth: 156, sortable: false, tooltip: false, align: 'center' },
  ];

  /** Última lista recibida del servidor; si el servicio cambia `listAll` (p. ej. al eliminar), se recarga. */
  private lastList: unknown = this.api.listAll();
  private readonly source = localPageSource<SistemaAlmacenamientoResponseDto>(
    () => this.api.getAll().pipe(tap((list) => (this.lastList = list))),
    this.columns,
    {
      value: (row, key) =>
        key === 'updatedAt' ? row.updatedAt || row.createdAt
        : key === 'departamento' ? row.departamento?.nombre ?? ''
        : readPath(row, key),
    },
  );
  readonly page = new CatalogTableState<SistemaAlmacenamientoResponseDto>(this.source.request);

  constructor() {
    effect(() => {
      const list = this.api.listAll();
      if (list !== this.lastList) untracked(() => this.reload());
    });
  }

  ngOnInit(): void {
    this.page.resetAndLoad();
    this.departamentoApi.getAll().subscribe((departamentos) => {
      const departamento: any = this.configurationImport.properties.find((p) => p.nameProperty === 'idDepartamento');
      if (departamento) {
        departamento.catalogValues = departamentos.map((d) => ({ label: d.nombre, value: d.idDepartamento }));
      }
    });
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

  displayUpdate(item: SistemaAlmacenamientoResponseDto): void {
    this.router.navigate(['actualizar', item.id], { relativeTo: this.route });
  }

  displayDelete(item: SistemaAlmacenamientoResponseDto): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  /** Abre el registro en modo consulta. */
  ver(item: SistemaAlmacenamientoResponseDto): void {
    this.router.navigate(['ver', item.id], { relativeTo: this.route });
  }
}
