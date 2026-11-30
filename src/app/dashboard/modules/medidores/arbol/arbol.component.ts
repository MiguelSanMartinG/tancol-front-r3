import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { LeyendaM3Pipe, LitrosAM3Pipe } from '../utils/equivalencia-m3.pipe';
import { AvisoConsumo, aNumero, evaluarCaptura } from '../utils/alerta-consumo';
import { ConfirmarConsumoComponent } from '../utils/confirmar-consumo.component';
import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { MessageService } from 'primeng/api';
import { BitacoraMedicionApiService } from '../services/bitacora-medicion.api.service';
import { MedidorApiService } from '../services/medidor.api.service';
import { BitacoraMedicionCreateDto } from '../services/dtos/bitacora-medicion.create.dto';
import { MedidorResponseDto } from '../services/dtos/medidor.response.dto';

type MedidorHierarchyNode = {
  id: string;
  nombre: string;
  tipoAgua: string;
  ultimaMedicion: number;
  medidoHoy: boolean;
  /** Nombre del medidor que lo reemplazó (null = activo). */
  reemplazadoPor: string | null;
  fechaUltimaMedicion: string | null;
  children: MedidorHierarchyNode[];
};

type MedidorTreeCanvasNode = {
  id: string;
  nombre: string;
  ultimaMedicion: number;
  ultimaMedicionLitros: number;
  medidoHoy: boolean;
  reemplazadoPor: string | null;
  fechaUltimaMedicion: string | null;
  parentId: string | null;
  x: number;
  y: number;
};

type MedidorTreeCanvasEdge = {
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

type MedidorTreeCanvas = {
  hasData: boolean;
  width: number;
  height: number;
  levelPositions: number[];
  nodes: MedidorTreeCanvasNode[];
  edges: MedidorTreeCanvasEdge[];
};

/** Zoom máximo del árbol (250 %). */
const ZOOM_MAXIMO = 2.5;

@Component({
  selector: 'app-medidor-arbol',
  standalone: true,
  imports: [RequiredMarkerDirective, 
    CommonModule,
    LeyendaM3Pipe,
    LitrosAM3Pipe,
    ConfirmarConsumoComponent,
    AppPrimengModule,
    BotonRegresarComponent,
    HeaderComponent,
    ReactiveFormsModule,
  ],
  templateUrl: './arbol.component.html',
})
export class ArbolComponent implements OnInit {
  private medidorApi = inject(MedidorApiService);
  private bitacoraApi = inject(BitacoraMedicionApiService);
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  @ViewChild('diagramViewport') diagramViewport?: ElementRef<HTMLDivElement>;

  showCapturaMedicionDialog = false;
  capturaFechaHoy = new Date();
  idMedidorSeleccionado = signal<string>('');
  searchTerm = signal<string>('');
  zoomLevel = signal<number>(1);
  viewportWidth = signal<number>(0);
  viewportHeight = signal<number>(0);
  panX = signal<number>(0);
  panY = signal<number>(0);
  isPanning = signal<boolean>(false);

  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;
  private hasDragged = false;
  private ignoreNextNodeClick = false;

  formularioMedicion = this.fb.group({
    idMedidor: [{ value: '', disabled: true }, [Validators.required]],
    medicionActual: [0, [Validators.required, Validators.min(0)]],
    liquidado: [0, [Validators.min(0)]],
    quedadoEnPipa: [0, [Validators.min(0)]],
    litrosMinuto: [null as number | null, [Validators.pattern(/^-?\d+(\.\d{1,2})?$/)]],
    comentario: [''],
  });

  arbolMedidores = computed<MedidorHierarchyNode[]>(() =>
    this.buildHierarchyTree(this.medidorApi.listAll())
  );
  arbolCanvas = computed<MedidorTreeCanvas>(() => this.buildTreeCanvas(this.arbolMedidores()));
  fitScale = computed<number>(() => {
    const width = this.arbolCanvas().width;
    const viewport = this.viewportWidth();
    const height = this.arbolCanvas().height;
    const viewportHeight = this.viewportHeight();

    if (!width || !viewport || !height || !viewportHeight) {
      return 1;
    }

    const availableWidth = Math.max(0, viewport - 20);
    const availableHeight = Math.max(0, viewportHeight - 20);
    const scaleByWidth = availableWidth / width;
    const scaleByHeight = availableHeight / height;

    return Math.min(1, scaleByWidth, scaleByHeight);
  });
  effectiveScale = computed<number>(() => this.fitScale() * this.zoomLevel());
  /** Medidores activos (los reemplazados se cuentan aparte para que cuadre con medidos + pendientes). */
  totalNodos = computed<number>(() => this.arbolCanvas().nodes.filter((node) => !node.reemplazadoPor).length);
  nodosReemplazados = computed<number>(() => this.arbolCanvas().nodes.filter((node) => !!node.reemplazadoPor).length);
  nodosMedidosHoy = computed<number>(() => this.arbolCanvas().nodes.filter((node) => node.medidoHoy && !node.reemplazadoPor).length);
  nodosPendientes = computed<number>(
    () => this.arbolCanvas().nodes.filter((node) => !node.medidoHoy && !node.reemplazadoPor).length
  );
  medidorSeleccionado = computed<MedidorResponseDto | null>(() => {
    const id = this.idMedidorSeleccionado();
    if (!id) {
      return null;
    }

    const { nodesById } = this.buildGraph(this.medidorApi.listAll());
    return nodesById.get(id) ?? null;
  });
  medidorSeleccionadoLabel = computed<string>(() => {
    const medidor = this.medidorSeleccionado();
    if (!medidor) {
      return '';
    }
    return medidor.alias ? `${medidor.nombre} (${medidor.alias})` : medidor.nombre;
  });
  /** Confirmación previa a guardar la lectura (incluye aviso si el consumo sale de lo común). */
  confirmarConsumoVisible = false;
  confirmarLecturaLitros = 0;
  confirmarNombreMedidor = '';
  /** Aviso no restrictivo si el consumo del día sale negativo o supera la alerta del medidor. */
  avisoCaptura(): AvisoConsumo | null {
    return evaluarCaptura(
      this.formularioMedicion.get('medicionActual'),
      this.lecturaInicialSugerida(),
      this.medidorSeleccionado()?.alertaConsumoLitros,
    );
  }
  lecturaInicialSugerida = computed<number>(() =>
    this.toLitros(this.medidorSeleccionado()?.ultimaMedicion ?? 0)
  );
  unidadMedicionSeleccionada = computed<string>(() => 'LTS');

  ngOnInit(): void {
    this.medidorApi.getAll().subscribe();
  }

  ngAfterViewInit(): void {
    const element = this.diagramViewport?.nativeElement;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      const height = entries[0]?.contentRect.height ?? 0;
      this.viewportWidth.set(width);
      this.viewportHeight.set(height);
    });

    resizeObserver.observe(element);
    this.destroyRef.onDestroy(() => resizeObserver.disconnect());
  }

  regresar() {
    this.router.navigate(['../principal'], { relativeTo: this.route });
  }

  onSearchInput(event: Event) {
    const target = event.target as HTMLInputElement | null;
    this.searchTerm.set((target?.value ?? '').trim().toLowerCase());
    clearTimeout(this.temporizadorBusqueda);
    if (this.searchTerm()) this.temporizadorBusqueda = setTimeout(() => this.centrarBusqueda(), 350);
  }

  clearSearch() {
    this.searchTerm.set('');
  }

  // ===== Camino al origen al pasar el cursor =====
  readonly hoverId = signal<string | null>(null);
  /** Medidor bajo el cursor y todos sus padres hasta el origen. */
  readonly caminoIds = computed<Set<string>>(() => {
    const id = this.hoverId();
    const ids = new Set<string>();
    if (!id) return ids;
    const porId = new Map(this.arbolCanvas().nodes.map((n) => [n.id, n]));
    let actual = porId.get(id);
    while (actual && !ids.has(actual.id)) {
      ids.add(actual.id);
      actual = actual.parentId ? porId.get(actual.parentId) : undefined;
    }
    return ids;
  });
  readonly nodoHover = computed(() => this.arbolCanvas().nodes.find((n) => n.id === this.hoverId()) ?? null);
  /** «Origen › … › Medidor» del medidor bajo el cursor. */
  readonly caminoTexto = computed<string>(() => {
    const porId = new Map(this.arbolCanvas().nodes.map((n) => [n.id, n]));
    const nombres: string[] = [];
    let actual = this.nodoHover();
    const vistos = new Set<string>();
    while (actual && !vistos.has(actual.id)) {
      vistos.add(actual.id);
      nombres.unshift(actual.nombre);
      actual = actual.parentId ? porId.get(actual.parentId) ?? null : null;
    }
    return nombres.join(' › ');
  });

  enCamino(edge: MedidorTreeCanvasEdge): boolean {
    const camino = this.caminoIds();
    return camino.has(edge.fromId) && camino.has(edge.toId);
  }

  nombreNivel(nivel: number): string {
    return nivel === 0 ? 'ORIGEN' : `DISTRIBUCIÓN · NIVEL ${nivel}`;
  }

  /** Ctrl (o ⌘) + rueda del ratón: acerca o aleja. Sin la tecla, la página se desplaza normal. */
  alRueda(event: WheelEvent) {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (event.deltaY < 0) this.zoomIn();
    else this.zoomOut();
  }

  private temporizadorBusqueda?: ReturnType<typeof setTimeout>;

  /** Centra en pantalla el primer medidor que coincide con la búsqueda. */
  private centrarBusqueda() {
    const viewport = this.diagramViewport?.nativeElement;
    const nodo = this.arbolCanvas().nodes.find((n) => this.nodeMatchesSearch(n));
    if (!viewport || !nodo) return;
    const elemento = viewport.querySelector<HTMLElement>(`[data-medidor="${nodo.id}"]`);
    if (!elemento) return;
    const vp = viewport.getBoundingClientRect();
    const el = elemento.getBoundingClientRect();
    this.panX.update((x) => x + (vp.left + vp.width / 2) - (el.left + el.width / 2));
    this.panY.update((y) => y + (vp.top + vp.height / 2) - (el.top + el.height / 2));
  }

  zoomIn() {
    this.zoomLevel.update((value) => Math.min(ZOOM_MAXIMO, +(value + 0.1).toFixed(2)));
  }

  zoomOut() {
    this.zoomLevel.update((value) => Math.max(0.4, +(value - 0.1).toFixed(2)));
  }

  resetZoom() {
    this.zoomLevel.set(1);
  }

  resetView() {
    this.zoomLevel.set(1);
    this.panX.set(0);
    this.panY.set(0);
  }

  startPan(event: MouseEvent) {
    this.isPanning.set(true);
    this.hasDragged = false;
    this.panStartX = event.clientX;
    this.panStartY = event.clientY;
    this.panOriginX = this.panX();
    this.panOriginY = this.panY();
  }

  movePan(event: MouseEvent) {
    if (!this.isPanning()) {
      return;
    }

    const deltaX = event.clientX - this.panStartX;
    const deltaY = event.clientY - this.panStartY;

    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
      this.hasDragged = true;
    }

    this.panX.set(this.panOriginX + deltaX);
    this.panY.set(this.panOriginY + deltaY);
  }

  endPan() {
    if (this.isPanning() && this.hasDragged) {
      this.ignoreNextNodeClick = true;
    }

    this.isPanning.set(false);
  }

  onNodeClick(idMedidor: string) {
    if (this.ignoreNextNodeClick) {
      this.ignoreNextNodeClick = false;
      return;
    }

    if (this.avisarSiReemplazado(idMedidor)) {
      return;
    }

    this.openCapturaMedicionDialog(idMedidor);
  }

  /** Un medidor reemplazado ya no recibe lecturas: avisa y devuelve true. */
  private avisarSiReemplazado(idMedidor: string): boolean {
    const { nodesById } = this.buildGraph(this.medidorApi.listAll());
    const medidor = nodesById.get(idMedidor);
    const reemplazo = medidor?.reemplazadoPor;
    if (!medidor || !reemplazo) {
      return false;
    }

    this.messageService.add({
      key: 'center',
      severity: 'info',
      summary: 'Medidor reemplazado',
      detail: `${medidor.nombre} fue reemplazado por ${reemplazo.nombre}; captura la lectura en ${reemplazo.nombre}.`
    });
    return true;
  }

  nodeMatchesSearch(node: MedidorTreeCanvasNode): boolean {
    const term = this.searchTerm();
    if (!term) {
      return false;
    }

    return (
      node.nombre.toLowerCase().includes(term) ||
      node.id.toLowerCase().includes(term) ||
      `${node.ultimaMedicion}`.includes(term) ||
      `${node.ultimaMedicionLitros}`.includes(term)
    );
  }

  openCapturaMedicionDialog(idMedidor: string) {
    this.idMedidorSeleccionado.set(idMedidor);
    this.formularioMedicion.reset({
      idMedidor,
      medicionActual: 0,
      liquidado: 0,
      quedadoEnPipa: 0,
      litrosMinuto: null,
      comentario: '',
    });
    this.showCapturaMedicionDialog = true;
  }

  closeCapturaMedicionDialog() {
    this.showCapturaMedicionDialog = false;
    this.idMedidorSeleccionado.set('');
  }

  registrarMedicion(consumoConfirmado = false) {
    if (!this.idMedidorSeleccionado()) {
      this.messageService.add({
        key: 'center',
        severity: 'warn',
        summary: '¡Precaución!',
        detail: 'No se encontró el medidor seleccionado.'
      });
      return;
    }

    if (this.avisarSiReemplazado(this.idMedidorSeleccionado())) {
      this.closeCapturaMedicionDialog();
      return;
    }

    if (!this.formularioMedicion.valid) {
      this.formularioMedicion.markAllAsTouched();
      this.messageService.add({
        key: 'center',
        severity: 'warn',
        summary: '¡Precaución!',
        detail: 'Hay campos inválidos o faltan campos por llenar.'
      });
      return;
    }

    const lecturaLitros = aNumero(this.formularioMedicion.get('medicionActual')?.value);
    if (lecturaLitros === null) {
      this.formularioMedicion.markAllAsTouched();
      this.messageService.add({
        key: 'center',
        severity: 'warn',
        summary: '¡Precaución!',
        detail: 'Captura una lectura válida en LTS.'
      });
      return;
    }

    if (!consumoConfirmado) {
      this.confirmarLecturaLitros = lecturaLitros;
      this.confirmarNombreMedidor = this.medidorSeleccionadoLabel();
      this.confirmarConsumoVisible = true;
      return;
    }

    const form = this.formularioMedicion.getRawValue();
    const request: BitacoraMedicionCreateDto = {
      idMedidor: this.idMedidorSeleccionado(),
      medicionActual: Number(form.medicionActual ?? 0),
      liquidado: Number(form.liquidado ?? 0),
      quedadoEnPipa: Number(form.quedadoEnPipa ?? 0),
      litrosMinuto: form.litrosMinuto == null ? undefined : Number(form.litrosMinuto),
      comentario: form.comentario ?? '',
    };

    this.bitacoraApi.create(request).subscribe(() => {
      this.messageService.add({
        key: 'top-right',
        severity: 'success',
        summary: '¡Registro exitoso!',
        detail: 'Se ha registrado la medición'
      });
      this.showCapturaMedicionDialog = false;
      this.idMedidorSeleccionado.set('');
      this.formularioMedicion.reset({
        idMedidor: '',
        medicionActual: 0,
        liquidado: 0,
        quedadoEnPipa: 0,
        litrosMinuto: null,
        comentario: '',
      });
      this.medidorApi.getAll().subscribe();
    });
  }

  /** La medición ya viene en litros. */
  private toLitros(valorLitros: number): number {
    return Number(valorLitros || 0);
  }

  private buildHierarchyTree(medidores: MedidorResponseDto[]): MedidorHierarchyNode[] {
    if (medidores.length === 0) {
      return [];
    }

    const { nodesById, childrenByParent, rootIds } = this.buildGraph(medidores);

    return rootIds
      .filter((id) => nodesById.has(id))
      .map((id) => this.createHierarchyNode(id, nodesById, childrenByParent, new Set<string>()));
  }

  private createHierarchyNode(
    id: string,
    nodesById: Map<string, MedidorResponseDto>,
    childrenByParent: Map<string, Set<string>>,
    ancestors: Set<string>
  ): MedidorHierarchyNode {
    const medidor = nodesById.get(id)!;
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(id);

    const children = [...(childrenByParent.get(id) ?? [])]
      .filter((childId) => nodesById.has(childId) && !nextAncestors.has(childId))
      .map((childId) => this.createHierarchyNode(childId, nodesById, childrenByParent, nextAncestors));

    return {
      id: medidor.idMedidor,
      nombre: medidor.nombre,
      tipoAgua: medidor.tipoAgua,
      ultimaMedicion: medidor.ultimaMedicion ?? 0,
      medidoHoy: this.isFechaHoy(medidor.fechaUltimaMedicion),
      reemplazadoPor: medidor.reemplazadoPor?.nombre ?? null,
      fechaUltimaMedicion: medidor.fechaUltimaMedicion ?? null,
      children,
    };
  }

  private buildTreeCanvas(roots: MedidorHierarchyNode[]): MedidorTreeCanvas {
    if (roots.length === 0) {
      return {
        hasData: false,
        width: 0,
        height: 0,
        levelPositions: [],
        nodes: [],
        edges: [],
      };
    }

    const leftPadding = 170;
    const rightPadding = 36;
    const topPadding = 34;
    const levelSpacing = 150;
    const levelLabelOffsetY = 12;
    const nodeCenterOffsetY = 44;
    const nodeDiameter = 38;
    const minColumnSpacing = 150;
    const minWidth = 860;

    const entries: Array<{
      id: string;
      nombre: string;
      ultimaMedicion: number;
      ultimaMedicionLitros: number;
      medidoHoy: boolean;
      reemplazadoPor: string | null;
      fechaUltimaMedicion: string | null;
      level: number;
      parentId: string | null;
      order: number;
    }> = [];
    let order = 0;

    const visit = (
      node: MedidorHierarchyNode,
      level: number,
      parentId: string | null,
      ancestors: Set<string>
    ) => {
      if (ancestors.has(node.id)) {
        return;
      }

      entries.push({
        id: node.id,
        nombre: node.nombre,
        ultimaMedicion: node.ultimaMedicion,
        ultimaMedicionLitros: this.toLitros(node.ultimaMedicion),
        medidoHoy: node.medidoHoy,
        reemplazadoPor: node.reemplazadoPor,
        fechaUltimaMedicion: node.fechaUltimaMedicion,
        level,
        parentId,
        order: order++,
      });

      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);

      for (const child of node.children) {
        visit(child, level + 1, node.id, nextAncestors);
      }
    };

    for (const root of roots) {
      visit(root, 0, null, new Set<string>());
    }

    const byLevel = new Map<number, typeof entries>();
    let maxLevel = 0;

    for (const entry of entries) {
      const current = byLevel.get(entry.level) ?? [];
      current.push(entry);
      byLevel.set(entry.level, current);
      maxLevel = Math.max(maxLevel, entry.level);
    }

    let maxNodesInLevel = 0;
    for (const levelEntries of byLevel.values()) {
      maxNodesInLevel = Math.max(maxNodesInLevel, levelEntries.length);
    }

    const drawAreaWidth = Math.max(
      minWidth,
      leftPadding +
        rightPadding +
        Math.max(1, maxNodesInLevel - 1) * minColumnSpacing +
        nodeDiameter
    );
    const height = Math.max(
      330,
      topPadding +
        maxLevel * levelSpacing +
        nodeCenterOffsetY +
        nodeDiameter +
        36
    );

    const levelPositions: number[] = [];
    const nodePositionById = new Map<string, { x: number; y: number }>();
    const nodes: MedidorTreeCanvasNode[] = [];

    for (let level = 0; level <= maxLevel; level++) {
      const levelEntries = [...(byLevel.get(level) ?? [])].sort((a, b) => a.order - b.order);
      const rowStartY = topPadding + level * levelSpacing;
      const y = rowStartY + nodeCenterOffsetY;
      levelPositions.push(rowStartY + levelLabelOffsetY);

      if (levelEntries.length === 0) {
        continue;
      }

      if (levelEntries.length === 1) {
        const onlyNode = levelEntries[0];
        const centerX = leftPadding + (drawAreaWidth - leftPadding - rightPadding) / 2;
        nodePositionById.set(onlyNode.id, { x: centerX, y });
        nodes.push({
          id: onlyNode.id,
          nombre: onlyNode.nombre,
          ultimaMedicion: onlyNode.ultimaMedicion,
          ultimaMedicionLitros: this.toLitros(onlyNode.ultimaMedicion),
          medidoHoy: onlyNode.medidoHoy,
          reemplazadoPor: onlyNode.reemplazadoPor,
          fechaUltimaMedicion: onlyNode.fechaUltimaMedicion,
          parentId: onlyNode.parentId,
          x: centerX,
          y,
        });
        continue;
      }

      const usableWidth = drawAreaWidth - leftPadding - rightPadding;
      const gap = usableWidth / (levelEntries.length - 1);

      levelEntries.forEach((entry, index) => {
        const x = leftPadding + gap * index;
        nodePositionById.set(entry.id, { x, y });
        nodes.push({
          id: entry.id,
          nombre: entry.nombre,
          ultimaMedicion: entry.ultimaMedicion,
          ultimaMedicionLitros: this.toLitros(entry.ultimaMedicion),
          medidoHoy: entry.medidoHoy,
          reemplazadoPor: entry.reemplazadoPor,
          fechaUltimaMedicion: entry.fechaUltimaMedicion,
          parentId: entry.parentId,
          x,
          y,
        });
      });
    }

    const nodeRadius = nodeDiameter / 2;
    const edges: MedidorTreeCanvasEdge[] = entries
      .filter((entry) => !!entry.parentId)
      .map((entry) => {
        const from = nodePositionById.get(entry.parentId!);
        const to = nodePositionById.get(entry.id);

        if (!from || !to) {
          return null;
        }

        return {
          fromId: entry.parentId!,
          toId: entry.id,
          x1: from.x,
          y1: from.y + nodeRadius,
          x2: to.x,
          y2: to.y - nodeRadius,
        };
      })
      .filter((item): item is MedidorTreeCanvasEdge => !!item);

    return {
      hasData: true,
      width: drawAreaWidth,
      height,
      levelPositions,
      nodes,
      edges,
    };
  }

  private buildGraph(medidores: MedidorResponseDto[]) {
    const nodesById = new Map<string, MedidorResponseDto>();
    const childrenByParent = new Map<string, Set<string>>();
    const childIds = new Set<string>();
    const topLevelOrder: string[] = [];
    const topLevelSeen = new Set<string>();

    for (const medidor of medidores) {
      if (!topLevelSeen.has(medidor.idMedidor)) {
        topLevelSeen.add(medidor.idMedidor);
        topLevelOrder.push(medidor.idMedidor);
      }
      this.collectMedidor(medidor, null, nodesById, childrenByParent, childIds);
    }

    const rootIds = topLevelOrder.filter((id) => !childIds.has(id) && nodesById.has(id));

    return {
      nodesById,
      childrenByParent,
      rootIds: rootIds.length > 0 ? rootIds : topLevelOrder,
    };
  }

  private collectMedidor(
    medidor: MedidorResponseDto,
    parentId: string | null,
    nodesById: Map<string, MedidorResponseDto>,
    childrenByParent: Map<string, Set<string>>,
    childIds: Set<string>
  ) {
    const existing = nodesById.get(medidor.idMedidor);
    nodesById.set(medidor.idMedidor, this.mergeMedidor(existing, medidor));

    if (parentId) {
      const children = childrenByParent.get(parentId) ?? new Set<string>();
      children.add(medidor.idMedidor);
      childrenByParent.set(parentId, children);
      childIds.add(medidor.idMedidor);
    }

    for (const child of medidor.medidoresHijos ?? []) {
      this.collectMedidor(child, medidor.idMedidor, nodesById, childrenByParent, childIds);
    }
  }

  private mergeMedidor(
    existing: MedidorResponseDto | undefined,
    incoming: MedidorResponseDto
  ): MedidorResponseDto {
    if (!existing) {
      return incoming;
    }

    const existingChildren = existing.medidoresHijos ?? [];
    const incomingChildren = incoming.medidoresHijos ?? [];
    const childrenById = new Map<string, MedidorResponseDto>();

    for (const child of existingChildren) {
      childrenById.set(child.idMedidor, child);
    }

    for (const child of incomingChildren) {
      const current = childrenById.get(child.idMedidor);
      childrenById.set(child.idMedidor, current ? this.mergeMedidor(current, child) : child);
    }

    const mergedChildren = [...childrenById.values()];

    return {
      ...existing,
      ...incoming,
      medidoresHijos: mergedChildren.length > 0 ? mergedChildren : undefined,
    };
  }

  private isFechaHoy(fecha: string | null): boolean {
    if (!fecha) {
      return false;
    }

    const parsed = new Date(fecha);
    if (isNaN(parsed.getTime())) {
      return false;
    }

    const hoy = new Date();
    return (
      parsed.getFullYear() === hoy.getFullYear() &&
      parsed.getMonth() === hoy.getMonth() &&
      parsed.getDate() === hoy.getDate()
    );
  }
}
