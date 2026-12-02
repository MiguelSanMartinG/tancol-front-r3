import { CasillaSeleccionComponent, COLUMNA_SELECCION, EliminarSeleccionComponent, SeleccionTabla } from '@shared/components/eliminar-seleccion';
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { EmpleadoApiService } from '../../empleados/services/empleado.api.service';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ImportFileComponent, ImportacionLote } from '@shared/components/import-file/import-file.component';
import { getEmpleadoNombreCompleto } from '../../empleados/services/dtos/empleado.response';
import { StatusBinaryReadOnlyComponent } from '@shared/components/status-binary-read-only/status-binary-read-only.component';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import {
  CatalogTableState,
  NativeColumn,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
} from '@shared/ui/native-table';
import { EditarComponent } from '../editar/editar.component';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { RegistrarAlmacenComponent } from '../registrar/registrar.component';
import { AlmacenApiService } from '../services/almacen.api.service';
import { AlmacenResponseDto } from '../services/dtos/almacen.response.dto';

const ESTADO = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
];

@Component({
  selector: 'app-principal',
  imports: [CasillaSeleccionComponent, EliminarSeleccionComponent, 
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    RegistrarAlmacenComponent,
    EditarComponent,
    StatusBinaryReadOnlyComponent,
    EliminarComponent,
    ImportFileComponent,
    DatetimePipe,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  readonly api = inject(AlmacenApiService);
  private readonly empleadoApi = inject(EmpleadoApiService);
  readonly page = new CatalogTableState<AlmacenResponseDto>((query) => this.api.getPage(query));
  @ViewChild(RegistrarAlmacenComponent) registrarComponent!: RegistrarAlmacenComponent;
  @ViewChild(EditarComponent) editarComponent!: EditarComponent;
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(ImportFileComponent) importFile?: ImportFileComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }

  readonly configurationImport = {
    // Botón «Descargar plantilla» en el paso 1 de Importar.
    plantilla: { titulo: 'Almacenes' },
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
        aliases: ['Almacén', 'Almacen', 'Nombre del almacén'],
        column: '',
        unique: true,
        id: false,
        required: true,
        type: 'text',
      },
      {
        nameProperty: 'idResponsable',
        label: 'Responsable',
        catalogo: 'Empleados',
        aliases: ['Empleado responsable', 'Encargado', 'Responsable del almacén'],
        column: '',
        unique: false,
        id: false,
        required: false,
        type: 'catalog',
        // Empleados activos por nombre completo; se llena al cargar los empleados.
        catalogValues: [] as { label: string; value: string }[],
      },
    ],
    columns: [
      { header: 'Nombre', key: 'nombre', width: 30 },
      { header: 'Responsable', key: 'responsableNombre', width: 30 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    titleDownload: 'almacenes',
  };

  private readonly apiSeleccion = inject(AlmacenApiService);
  /** Registros marcados en la columna 1 para eliminarlos juntos. */
  readonly seleccion = new SeleccionTabla<AlmacenResponseDto>({
    clave: (f) => f.id,
    etiqueta: (f) => f.nombre,
    eliminar: (f) => this.apiSeleccion.delete(f.id),
    cargarTodos: () => this.page.cargarTodos(),
    total: () => this.page.total(),
  });

  readonly columns: NativeColumn<AlmacenResponseDto>[] = [
    COLUMNA_SELECCION,
    { id: 'index', label: 'ID', width: 72, minWidth: 56, sortable: false, tooltip: false, align: 'left' },
    { id: 'nombre', label: 'Nombre', field: 'nombre', width: 240, filter: { type: 'text' }, align: 'left' },
    { id: 'responsableNombre', label: 'Responsable', field: 'responsableNombre', width: 220, sortable: false, align: 'left' },
    { id: 'status', label: 'Estado', width: 120, filter: { type: 'select', options: ESTADO }, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acciones', width: 164, minWidth: 156, sortable: false, tooltip: false, align: 'center' },
  ];

  ngOnInit(): void {
    this.page.resetAndLoad();
    // Los diálogos de registrar y editar leen los empleados de EmpleadoApiService.listAll.
    // También llenan el catálogo de responsables del importador.
    this.empleadoApi.getAll().subscribe((empleados) => {
      const responsable: any = this.configurationImport.properties.find((p) => p.nameProperty === 'idResponsable');
      if (responsable) {
        responsable.catalogValues = empleados
          .filter((e) => e.enabled)
          .map((e) => ({ label: getEmpleadoNombreCompleto(e), value: e.idEmpleado }));
      }
    });
  }

  ngOnDestroy(): void {
    this.page.destroy();
  }

  displayCreate(): void {
    this.registrarComponent.display = true;
  }

  displayUpdate(item: AlmacenResponseDto): void {
    this.editarComponent.soloLectura.set(false);
    this.editarComponent.itemDto.set({ ...item });
    this.editarComponent.display = true;
  }

  /** Abre el registro en modo consulta. */
  ver(item: AlmacenResponseDto): void {
    this.editarComponent.soloLectura.set(true);
    this.editarComponent.itemDto.set({ ...item });
    this.editarComponent.display = true;
  }

  displayDelete(item: AlmacenResponseDto): void {
    this.eliminarComponent.itemDto.set({ ...item });
    this.eliminarComponent.display = true;
  }

  exportar(): void {
    this.api.getAll().subscribe((list) => this.importFile?.export(list));
  }
}
