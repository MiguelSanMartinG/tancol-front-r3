import { aplicarFormatoTancol, cargarLogoTancol, DatosPdfTancol, dibujarDescargaTancol, nombreArchivoPdf, opcionesTablaTancol, PDF_MARGEN, usuarioSesionPdf } from '@shared/utils/pdf-tancol';
import { from, mergeMap, catchError, of } from 'rxjs';
import { DateRangeComponent } from '@shared/components/date-range/date-range.component';
﻿import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { Component, inject, OnDestroy, OnInit, ViewChild, signal } from '@angular/core';
import { FormGroup, FormControl, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CalendarModule } from 'primeng/calendar';
import { TagModule } from 'primeng/tag';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { DatetimePipe } from '@shared/pipes/datetime.pipe';
import {
  CatalogPageQuery,
  CatalogTableState,
  formatRange,
  NativeColumn,
  NativeFilters,
  NativeTableComponent,
  NATIVE_TABLE_IMPORTS,
  parseRange,
} from '@shared/ui/native-table';
import { LiquidacionApiService } from '../services/liquidacion.api.service';
import { LiquidacionListItem } from '../services/dtos/liquidacion.response.dto';
import { CommonModule } from '@angular/common';
import { EliminarComponent } from '../eliminar/eliminar.component';
import { ActivatedRoute, Router } from '@angular/router';
import { EmpleadoApiService } from '../../empleados/services/empleado.api.service';
import { getEmpleadoNombreCompleto } from '../../empleados/services/dtos/empleado.response';
import { RutasApiService } from '../../rutas/services/rutas-api.service';
import { VehiculosApiService } from '../../vehiculos/services/vehiculos-api.service';

interface FilterOption { label: string; value: string; }

type Severidad = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

/** Estatus de liquidación → etiqueta legible y color del chip. */
const ESTATUS: Record<string, { label: string; severity: Severidad }> = {
  BORRADOR: { label: 'Borrador', severity: 'warn' },
  PENDIENTE: { label: 'Pendiente', severity: 'info' },
  'POR AUTORIZAR': { label: 'Por autorizar', severity: 'warn' },
  AUTORIZAR: { label: 'Por autorizar', severity: 'warn' },
  AUTORIZADO: { label: 'Autorizado', severity: 'success' },
  AUTORIZADA: { label: 'Autorizada', severity: 'success' },
  COMPLETADA: { label: 'Completada', severity: 'success' },
  FINALIZADA: { label: 'Finalizada', severity: 'success' },
  FINALIZADO: { label: 'Finalizado', severity: 'success' },
  CERRADA: { label: 'Cerrada', severity: 'secondary' },
  CERRADO: { label: 'Cerrado', severity: 'secondary' },
  CANCELADA: { label: 'Cancelada', severity: 'danger' },
  CANCELADO: { label: 'Cancelado', severity: 'danger' },
};

/** Estatus que existen en el back (enum EstadosLiquidacion). */
const ESTATUS_LIQUIDACION: FilterOption[] = [
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'FINALIZADA', label: 'Finalizada' },
  { value: 'CANCELADA', label: 'Cancelada' },
];

function claveEstatus(value: unknown): string {
  return String(value ?? '').trim().toUpperCase().replace(/_/g, ' ');
}

function etiquetaEstatus(value: unknown): string {
  const clave = claveEstatus(value);
  if (!clave) return '';
  const conocido = ESTATUS[clave];
  if (conocido) return conocido.label;
  return clave.charAt(0) + clave.slice(1).toLowerCase();
}

/** Date local → 'YYYY-MM-DD' (formato que espera el back en los rangos de fecha). */
/** Semana actual de lunes a domingo (la tabla muestra esta semana si no se consulta otro rango). */
function semanaLunesDomingo(base = new Date()): { lunes: Date; domingo: Date } {
  const lunes = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  const domingo = new Date(lunes);
  domingo.setDate(lunes.getDate() + 6);
  return { lunes, domingo };
}

function ymd(date: Date): string {
  return date.toLocaleDateString('en-CA');
}

/** Intersección de dos rangos 'desde..hasta' (YYYY-MM-DD se compara como texto). */
function intersectarRangos(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  const ra = parseRange(a);
  const rb = parseRange(b);
  const desde = [ra.from, rb.from].filter(Boolean).sort().pop() ?? '';
  const hasta = [ra.to, rb.to].filter(Boolean).sort().shift() ?? '';
  return formatRange(desde, hasta);
}

@Component({
  selector: 'app-liquidacion-principal',
  standalone: true,
  imports: [DateRangeComponent, RequiredMarkerDirective, 
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    CalendarModule,
    TagModule,
    BotonRegresarComponent,
    HeaderComponent,
    AppPrimengModule,
    DatetimePipe,
    EliminarComponent,
    ...NATIVE_TABLE_IMPORTS,
  ],
  templateUrl: './principal.component.html',
  styleUrl: './principal.component.scss',
})
export class PrincipalComponent implements OnInit, OnDestroy {
  liquidacionApi = inject(LiquidacionApiService);
  @ViewChild(EliminarComponent) eliminarComponent!: EliminarComponent;
  @ViewChild(NativeTableComponent)
  set nativeTable(table: NativeTableComponent | undefined) {
    this.page.table = table;
  }
  router = inject(Router);
  route = inject(ActivatedRoute);
  empleadosApi = inject(EmpleadoApiService);
  rutasApi = inject(RutasApiService);
  vehiculosApi = inject(VehiculosApiService);

  // Filtros
  filtroFechas = new FormGroup({
    fechaInicio: new FormControl<Date | null>(semanaLunesDomingo().lunes),
    fechaFin: new FormControl<Date | null>(semanaLunesDomingo().domingo),
  });

  /** false al entrar: sin filtros del bloque superior se muestra la semana actual (lunes a domingo). */
  filtroFechaActivo = false;
  filtrosTabla = new FormGroup({
    rutas: new FormControl<string[]>([]),
    choferes: new FormControl<string[]>([]),
    ayudantes: new FormControl<string[]>([]),
    vehiculos: new FormControl<string[]>([]),
    estatus: new FormControl<string[]>([]),
  });
  /** Filtros contraídos: se ven fechas, ruta y chofer; «Más filtros» muestra ayudante, vehículo y estatus. */
  readonly masFiltros = signal(false);
  /** Cuántos de los filtros ocultos tienen algo seleccionado (se muestra en el botón «Más filtros»). */
  filtrosOcultosActivos(): number {
    const v = this.filtrosTabla.getRawValue();
    return [v.ayudantes, v.vehiculos, v.estatus].filter((x) => (x ?? []).length > 0).length;
  }
  listaRutas: FilterOption[] = [];
  listaChoferes: FilterOption[] = [];
  listaAyudantes: FilterOption[] = [];
  listaVehiculos: FilterOption[] = [];
  listaEstatus: FilterOption[] = [...ESTATUS_LIQUIDACION];

  readonly columns: NativeColumn<any>[] = [
    { id: 'folio', label: 'Folio', field: 'folio', width: 130, filter: { type: 'text' }, align: 'left' },
    { id: 'fecha', label: 'Fecha', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'ruta', label: 'Ruta', width: 160, filter: { type: 'text' }, align: 'left' },
    { id: 'chofer', label: 'Chofer', width: 220, filter: { type: 'text' }, align: 'left' },
    { id: 'bloqueNota', label: 'Bloque nota', field: 'bloqueNota', width: 130, filter: { type: 'text' }, align: 'left' },
    { id: 'partidas', label: 'Partidas', width: 110, filter: { type: 'number' }, align: 'left' },
    { id: 'totalEstimado', label: 'Total estimado', width: 150, filter: { type: 'number' }, align: 'left' },
    { id: 'createdAt', label: 'Creado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'estatus', label: 'Estatus', width: 140, align: 'left' },
    { id: 'updatedAt', label: 'Actualizado', width: 170, filter: { type: 'date' }, align: 'left' },
    { id: 'acciones', label: 'Acción', width: 100, minWidth: 90, sortable: false, tooltip: false, align: 'center' },
  ];

  /** Paginación, filtros y orden en el servidor (GET liquidacion/page). */
  readonly page = new CatalogTableState<LiquidacionListItem>((query) => {
    const consulta = this.conFiltrosSuperiores(query);
    // Al reiniciar la tabla (filtros, orden o búsqueda) se recalcula el totalizador con la misma consulta.
    if (query.page === 1) this.cargarTotalizador(consulta);
    return this.liquidacionApi.getPage(consulta);
  });

  // ===== Totalizador de venta por ruta y por chofer (mismos filtros que la tabla) =====
  readonly LIMITE_TOTALIZADOR = 2000;
  mostrarTotalizador = false;
  cargandoTotalizador = false;
  totalizador: {
    total: number;
    liquidaciones: number;
    registros: number;
    porRuta: { nombre: string; liquidaciones: number; total: number }[];
    porChofer: { nombre: string; liquidaciones: number; total: number }[];
    /** Pendientes y borradores: no se suman (solo cuentan las finalizadas). */
    sinConcluir: number;
    canceladas: { liquidaciones: number; total: number };
  } | null = null;
  private totalizadorSub: { unsubscribe(): void } | null = null;

  // Ayudantes por chofer: la lista no los trae, se toman del detalle de cada liquidación (solo al abrir el detalle).
  readonly LIMITE_AYUDANTES = 150;
  cargandoAyudantes = false;
  ayudantesIncompletos = false;
  private ayudantesPorChofer = new Map<string, string[]>();
  private idsTotalizador: string[] = [];
  private ayudantesCargadosPara = '';
  private ayudantesSub: { unsubscribe(): void } | null = null;

  alternarTotalizador(): void {
    this.mostrarTotalizador = !this.mostrarTotalizador;
    if (this.mostrarTotalizador) this.cargarAyudantes();
  }

  ayudantesDe(chofer: string): string[] {
    // Los nombres pueden traer espacios dobles (p. ej. «Luis Armando  Tudón»): se comparan normalizados.
    return this.ayudantesPorChofer.get(String(chofer ?? '').replace(/\s+/g, ' ').trim()) ?? [];
  }

  private ayudantesPromesa: Promise<void> = Promise.resolve();
  private terminarAyudantes: () => void = () => {};
  private filasTotalizador: LiquidacionListItem[] = [];

  private cargarAyudantes(): Promise<void> {
    const nombreDe = (e: any) => [e?.nombre, e?.apellidoPaterno, e?.apellidoMaterno].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    // Buzón 18: si la lista ya trae `ayudantes`, no hace falta pedir el detalle de cada liquidación.
    if (this.filasTotalizador.some((l: any) => Array.isArray(l?.ayudantes))) {
      const mapa = new Map<string, Set<string>>();
      for (const l of this.filasTotalizador as any[]) {
        const chofer = nombreDe(l?.chofer);
        if (!chofer) continue;
        const set = mapa.get(chofer) ?? new Set<string>();
        for (const a of l?.ayudantes ?? []) { const n = nombreDe(a); if (n) set.add(n); }
        mapa.set(chofer, set);
      }
      this.ayudantesPorChofer = new Map([...mapa].map(([k, v]) => [k, [...v].sort()]));
      this.ayudantesIncompletos = false;
      return Promise.resolve();
    }
    const ids = this.idsTotalizador.slice(0, this.LIMITE_AYUDANTES);
    const clave = ids.join(',');
    if (!ids.length || clave === this.ayudantesCargadosPara) return this.ayudantesPromesa;
    this.ayudantesCargadosPara = clave;
    this.ayudantesIncompletos = this.idsTotalizador.length > this.LIMITE_AYUDANTES;
    const mapa = new Map<string, Set<string>>();
    const nombre = (e: any) => [e?.nombre, e?.apellidoPaterno, e?.apellidoMaterno].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    // Si había una carga anterior, se cancela y se resuelve su promesa (el PDF que la esperaba no se queda colgado).
    this.ayudantesSub?.unsubscribe();
    this.terminarAyudantes();
    this.cargandoAyudantes = true;
    let terminar: () => void = () => {};
    this.ayudantesPromesa = new Promise<void>((resolve) => (terminar = resolve));
    this.terminarAyudantes = () => { this.cargandoAyudantes = false; terminar(); };
    this.ayudantesSub = from(ids)
      .pipe(mergeMap((id) => this.liquidacionApi.getOne(id).pipe(catchError(() => of(null))), 4))
      .subscribe({
        next: (detalle: any) => {
          for (const t of detalle?.totalizados ?? []) {
            for (const ch of t?.choferes ?? []) {
              const nChofer = nombre(ch?.empleado);
              if (!nChofer) continue;
              const set = mapa.get(nChofer) ?? new Set<string>();
              for (const a of ch?.ayudantes ?? []) {
                const nA = nombre(a?.empleado);
                if (nA) set.add(nA);
              }
              mapa.set(nChofer, set);
            }
          }
          this.ayudantesPorChofer = new Map([...mapa].map(([k, v]) => [k, [...v].sort()]));
        },
        complete: () => this.terminarAyudantes(),
        error: () => this.terminarAyudantes(),
      });
    return this.ayudantesPromesa;
  }

  // ===== Canceladas (opcional): totalizador aparte con su motivo =====
  incluirCanceladas = false;
  liquidacionesCanceladas: LiquidacionListItem[] = [];
  cargandoMotivos = false;
  private motivos = new Map<string, { motivo: string; usuario: string; fecha: string | null }>();
  private motivosCargadosPara = '';
  private motivosPromesa: Promise<void> = Promise.resolve();
  private motivosSub: { unsubscribe(): void } | null = null;
  private terminarMotivos: () => void = () => {};

  alCambiarIncluirCanceladas(): void {
    if (this.incluirCanceladas) void this.cargarMotivosCancelacion();
  }

  motivoDe(id: string) {
    return this.motivos.get(id) ?? null;
  }

  private cargarMotivosCancelacion(): Promise<void> {
    const ids = this.liquidacionesCanceladas.slice(0, this.LIMITE_AYUDANTES).map((l) => l.idLiquidacion);
    const clave = ids.join(',');
    if (!ids.length || clave === this.motivosCargadosPara) return this.motivosPromesa;
    this.motivosCargadosPara = clave;
    this.motivosSub?.unsubscribe();
    this.terminarMotivos();
    this.cargandoMotivos = true;
    let terminar: () => void = () => {};
    this.motivosPromesa = new Promise<void>((resolve) => (terminar = resolve));
    this.terminarMotivos = () => { this.cargandoMotivos = false; terminar(); };
    const usuarioDe = (u: any) =>
      typeof u === 'string' ? u : [u?.nombre, u?.apellidoPaterno, u?.apellidoMaterno].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || u?.nombreUsuario || u?.username || '';
    this.motivosSub = from(ids)
      .pipe(mergeMap((id) => this.liquidacionApi.getOne(id).pipe(catchError(() => of(null))), 4))
      .subscribe({
        next: (d: any) => {
          if (!d?.idLiquidacion) return;
          this.motivos.set(d.idLiquidacion, {
            motivo: String(d.motivoCancelacion ?? '').trim() || 'Sin motivo registrado',
            usuario: usuarioDe(d.usuarioCancelacion),
            fecha: d.fechaCancelacion ?? null,
          });
          this.motivos = new Map(this.motivos);
        },
        complete: () => this.terminarMotivos(),
        error: () => this.terminarMotivos(),
      });
    return this.motivosPromesa;
  }

  // ===== PDF del totalizador (rango consultado y filtros aplicados) =====
  exportandoTotalizador = false;

  /** Rango que está mostrando la tabla, en texto corto (p. ej. «01 dic – 07 dic 2026»). */
  get rangoConsultado(): string {
    const rango = this.rangoFechaSuperior();
    if (!rango) return 'Todas las fechas';
    const [desde, hasta] = rango.split('..');
    const f = (v: string, conAnio: boolean) => new Date(`${v}T12:00:00`).toLocaleDateString('es-MX', conAnio ? { day: '2-digit', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short' });
    if (desde && hasta) return desde === hasta ? f(desde, true) : `${f(desde, false)} – ${f(hasta, true)}`;
    return desde ? `Desde ${f(desde, true)}` : `Hasta ${f(hasta, true)}`;
  }

  private textoRango(): string {
    const rango = this.rangoFechaSuperior();
    if (!rango) return 'Todas las fechas';
    const [desde, hasta] = rango.split('..');
    const f = (v: string) => (v ? new Date(`${v}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) : '');
    if (desde && hasta) return desde === hasta ? `Del ${f(desde)}` : `Del ${f(desde)} al ${f(hasta)}`;
    return desde ? `Desde el ${f(desde)}` : `Hasta el ${f(hasta)}`;
  }

  private textoFiltros(): string {
    const v = this.filtrosTabla.getRawValue();
    const etiquetas = (lista: FilterOption[], ids: string[] | null | undefined) =>
      (ids ?? []).map((id) => lista.find((o) => String(o.value) === String(id))?.label ?? id).join(', ');
    const partes = [
      v.rutas?.length ? `Ruta: ${etiquetas(this.listaRutas, v.rutas)}` : '',
      v.choferes?.length ? `Chofer: ${etiquetas(this.listaChoferes, v.choferes)}` : '',
      v.ayudantes?.length ? `Ayudante: ${etiquetas(this.listaAyudantes, v.ayudantes)}` : '',
      v.vehiculos?.length ? `Vehículo: ${etiquetas(this.listaVehiculos, v.vehiculos)}` : '',
      v.estatus?.length ? `Estatus: ${etiquetas(this.listaEstatus, v.estatus)}` : '',
    ].filter(Boolean);
    return partes.join(' · ');
  }

  async exportarTotalizadorPdf(): Promise<void> {
    if (!this.totalizador || this.exportandoTotalizador) return;
    this.exportandoTotalizador = true;
    try {
      await this.cargarAyudantes();
      if (this.incluirCanceladas) await this.cargarMotivosCancelacion();
      const t = this.totalizador;
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
      const filtros = this.textoFiltros();
      const datos: DatosPdfTancol = {
        titulo: 'Totalizador de liquidaciones',
        subtitulo: this.textoRango() + (filtros ? ` · ${filtros}` : '') + (this.incluirCanceladas ? ' · Con canceladas' : ''),
        logo: await cargarLogoTancol(),
        usuario: usuarioSesionPdf(),
        fecha: new Date(),
      };
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
      const dinero = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
      const pct = (n: number) => (t.total ? `${((n / t.total) * 100).toFixed(1)} %` : '—');
      let y = dibujarDescargaTancol(doc, datos);

      autoTable(doc, opcionesTablaTancol({
        startY: y + 2,
        head: [['Venta total (finalizadas)', 'Liquidaciones', 'Rutas', 'Choferes', ...(this.incluirCanceladas ? ['Canceladas'] : [])]],
        body: [[dinero(t.total), String(t.liquidaciones), String(t.porRuta.length), String(t.porChofer.length),
          ...(this.incluirCanceladas ? [`${t.canceladas.liquidaciones} · ${dinero(t.canceladas.total)}`] : [])]],
        styles: { fontSize: 10, halign: 'center' },
        headStyles: { halign: 'center' },
      }));
      y = (doc as any).lastAutoTable.finalY + 6;

      /** Columnas con cifras a la derecha también en el encabezado y en la fila de totales. */
      const alinearCifras = (desde: number) => ({
        didParseCell: (data: any) => {
          if (data.column.index >= desde) data.cell.styles.halign = 'right';
        },
      });

      const titulo = (texto: string) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(0, 122, 161);
        doc.text(texto, PDF_MARGEN, y);
        y += 2;
      };

      titulo('Por ruta');
      autoTable(doc, opcionesTablaTancol({
        startY: y,
        head: [['Ruta', 'Liquidaciones', 'Venta', '% del total']],
        body: t.porRuta.length
          ? t.porRuta.map((r) => [r.nombre, String(r.liquidaciones), dinero(r.total), pct(r.total)])
          : [[{ content: 'Sin liquidaciones con estos filtros.', colSpan: 4 }]],
        foot: [['Total', String(t.liquidaciones), dinero(t.total), t.total ? '100 %' : '—']],
        ...alinearCifras(1),
      }));
      y = (doc as any).lastAutoTable.finalY + 8;

      titulo('Por chofer');
      autoTable(doc, opcionesTablaTancol({
        startY: y,
        head: [['Chofer', 'Ayudantes', 'Liquidaciones', 'Venta', '% del total']],
        body: t.porChofer.length
          ? t.porChofer.map((c) => [c.nombre, this.ayudantesDe(c.nombre).join(', ') || '—', String(c.liquidaciones), dinero(c.total), pct(c.total)])
          : [[{ content: 'Sin liquidaciones con estos filtros.', colSpan: 5 }]],
        foot: [['Total', '', String(t.liquidaciones), dinero(t.total), t.total ? '100 %' : '—']],
        columnStyles: { 1: { cellWidth: 55 } },
        ...alinearCifras(2),
      }));
      y = (doc as any).lastAutoTable.finalY + 6;

      if (this.incluirCanceladas) {
        y += 2;
        titulo(`Canceladas (${t.canceladas.liquidaciones})`);
        const fechaCorta = (v: string | null | undefined) =>
          v ? new Date(v).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
        autoTable(doc, opcionesTablaTancol({
          startY: y,
          head: [['Folio', 'Fecha', 'Ruta', 'Chofer', 'Total', 'Motivo de cancelación']],
          body: this.liquidacionesCanceladas.length
            ? this.liquidacionesCanceladas.map((l) => {
                const m = this.motivoDe(l.idLiquidacion);
                const quien = [m?.usuario, fechaCorta(m?.fecha)].filter(Boolean).join(' · ');
                return [l.folio, fechaCorta(l.fecha), this.getRutaNombre(l), this.getChoferNombre(l), dinero(this.getTotalEstimado(l)), (m?.motivo ?? '—') + (quien ? `\n(${quien})` : '')];
              })
            : [[{ content: 'Sin liquidaciones canceladas en este rango.', colSpan: 6 }]],
          foot: [['Total canceladas', '', '', String(t.canceladas.liquidaciones), dinero(t.canceladas.total), '']],
          styles: { fontSize: 8, overflow: 'linebreak' },
          columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 22 }, 2: { cellWidth: 18 }, 4: { cellWidth: 22 }, 5: { cellWidth: 60 } },
          didParseCell: (data: any) => {
            if (data.column.index === 4 || (data.section === 'foot' && data.column.index === 3)) data.cell.styles.halign = 'right';
          },
        }));
        y = (doc as any).lastAutoTable.finalY + 6;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      const notas = [
        'Solo incluye liquidaciones finalizadas. La venta es el total estimado de cada liquidación.' +
          (this.incluirCanceladas ? ' Las canceladas se muestran aparte y no se suman a la venta.' : ' No incluye canceladas.'),
      ];
      if (t.sinConcluir > 0) notas.push(`${t.sinConcluir} liquidación(es) pendiente(s) o en borrador no se incluyen.`);
      if (t.registros > this.LIMITE_TOTALIZADOR) notas.push(`Solo se sumaron las primeras ${this.LIMITE_TOTALIZADOR} de ${t.registros} liquidaciones.`);
      if (this.ayudantesIncompletos) notas.push(`Ayudantes de las primeras ${this.LIMITE_AYUDANTES} liquidaciones.`);
      doc.text(notas, PDF_MARGEN, y, { maxWidth: doc.internal.pageSize.getWidth() - PDF_MARGEN * 2 });

      aplicarFormatoTancol(doc, datos);
      doc.save(nombreArchivoPdf(datos.titulo, datos.fecha));
    } finally {
      this.exportandoTotalizador = false;
    }
  }

  private cargarTotalizador(consulta: CatalogPageQuery): void {
    this.totalizadorSub?.unsubscribe();
    this.cargandoTotalizador = true;
    this.totalizadorSub = this.liquidacionApi
      .getPage({ ...consulta, page: 1, pageSize: this.LIMITE_TOTALIZADOR })
      .subscribe({
        next: (resp) => {
          this.cargandoTotalizador = false;
          const items = resp?.items ?? [];
          const estado = (l: LiquidacionListItem) => String(l.estadosLiquidacion ?? '').toUpperCase();
          // Solo liquidaciones concluidas (FINALIZADA); las canceladas van aparte.
          const filas = items.filter((l) => estado(l) === 'FINALIZADA');
          this.liquidacionesCanceladas = items.filter((l) => estado(l) === 'CANCELADA');
          this.motivosCargadosPara = '';
          if (this.incluirCanceladas) void this.cargarMotivosCancelacion();
          const agrupar = (clave: (l: LiquidacionListItem) => string) => {
            const mapa = new Map<string, { nombre: string; liquidaciones: number; total: number }>();
            for (const l of filas) {
              const nombre = clave(l) || 'Sin asignar';
              const g = mapa.get(nombre) ?? { nombre, liquidaciones: 0, total: 0 };
              g.liquidaciones += 1;
              g.total += this.getTotalEstimado(l);
              mapa.set(nombre, g);
            }
            return [...mapa.values()].sort((a, b) => b.total - a.total);
          };
          this.idsTotalizador = filas.map((l) => l.idLiquidacion);
          this.filasTotalizador = filas;
          this.ayudantesCargadosPara = '';
          if (this.mostrarTotalizador) this.cargarAyudantes();
          this.totalizador = {
            total: filas.reduce((acc, l) => acc + this.getTotalEstimado(l), 0),
            liquidaciones: filas.length,
            registros: Number(resp?.total ?? items.length),
            sinConcluir: items.length - filas.length - this.liquidacionesCanceladas.length,
            canceladas: {
              liquidaciones: this.liquidacionesCanceladas.length,
              total: this.liquidacionesCanceladas.reduce((acc, l) => acc + this.getTotalEstimado(l), 0),
            },
            porRuta: agrupar((l) => this.getRutaNombre(l)),
            porChofer: agrupar((l) => this.getChoferNombre(l)),
          };
        },
        error: () => {
          this.cargandoTotalizador = false;
          this.totalizador = null;
        },
      });
  }

  ngOnInit(): void {
    this.empleadosApi.getAllFilter('?enabled=true').subscribe((empleados) => {
      const empleadosActivos = this.buildEmployeeOptions(empleados);
      this.listaChoferes = empleadosActivos;
      this.listaAyudantes = [...empleadosActivos];
    });
    this.rutasApi.getAllFilter().subscribe((rutas) => {
      this.listaRutas = this.ordenar(
        (rutas ?? []).map((ruta: any) => ({
          value: String(ruta.id),
          label: String(ruta.nombre || ruta.numero || ruta.id),
        })),
      );
    });
    this.vehiculosApi.getAllFilter().subscribe((vehiculos) => {
      this.listaVehiculos = this.ordenar(
        (vehiculos ?? []).map((vehiculo: any) => ({
          value: String(vehiculo.id),
          label: vehiculo.placas ? `${vehiculo.nombre} (${vehiculo.placas})` : String(vehiculo.nombre || vehiculo.id),
        })),
      );
    });
    this.page.resetAndLoad();
  }

  ngOnDestroy(): void {
    // Al salir no se siguen pidiendo detalles de liquidaciones para el totalizador.
    this.totalizadorSub?.unsubscribe();
    this.ayudantesSub?.unsubscribe();
    this.motivosSub?.unsubscribe();
    this.page.destroy();
  }

  // ======================
  //  FILTROS → SERVIDOR
  // ======================

  /**
   * Agrega al query de la tabla los filtros del bloque superior.
   * Los selects viajan como listas de ids (filter_rutaIds=uuid1,uuid2 …) para no chocar con el filtro de
   * texto de las columnas Ruta / Chofer. El rango de fechas se intersecta con el filtro de la columna Fecha.
   */
  private conFiltrosSuperiores(query: CatalogPageQuery): CatalogPageQuery {
    const filters: NativeFilters = { ...query.filters };
    const seleccion = this.filtrosTabla.getRawValue();
    const lista = (key: string, values: string[] | null | undefined) => {
      if (values?.length) filters[key] = values.join(',');
    };
    lista('rutaIds', seleccion.rutas);
    lista('choferIds', seleccion.choferes);
    lista('ayudanteIds', seleccion.ayudantes);
    lista('vehiculoIds', seleccion.vehiculos);
    lista('estatus', seleccion.estatus);

    const columnaFecha = typeof filters['fecha'] === 'string' ? (filters['fecha'] as string) : null;
    const fecha = intersectarRangos(columnaFecha, this.rangoFechaSuperior());
    if (fecha) filters['fecha'] = fecha;
    else delete filters['fecha'];

    return { ...query, filters };
  }

  /** Rango de fechas del bloque superior; por defecto (sin filtros aplicados) la semana actual, de lunes a domingo. */
  private rangoFechaSuperior(): string | null {
    if (!this.filtroFechaActivo) {
      if (this.hasAdvancedFilters()) return null;
      const { lunes, domingo } = semanaLunesDomingo();
      return `${ymd(lunes)}..${ymd(domingo)}`;
    }
    const inicio = this.filtroFechas.value.fechaInicio ?? null;
    const fin = this.filtroFechas.value.fechaFin ?? null;
    return formatRange(inicio ? ymd(inicio) : '', fin ? ymd(fin) : '');
  }

  private hasAdvancedFilters(): boolean {
    return Object.values(this.filtrosTabla.getRawValue()).some((values) => (values ?? []).length > 0);
  }

  // =================
  //  ACCIONES / UI
  // =================

  filtrarPorFechas() {
    this.filtroFechaActivo = Boolean(this.filtroFechas.value.fechaInicio || this.filtroFechas.value.fechaFin);
    this.page.resetAndLoad();
  }

  filtrarTabla(): void { this.page.resetAndLoad(); }

  limpiarFiltros() {
    const { lunes, domingo } = semanaLunesDomingo();
    this.filtroFechas.reset({
      fechaInicio: lunes,
      fechaFin: domingo,
    });
    this.filtrosTabla.reset({ rutas: [], choferes: [], ayudantes: [], vehiculos: [], estatus: [] });
    this.filtroFechaActivo = false;
    this.page.clearQuery();
  }

  estatusLabel(value: unknown): string {
    return etiquetaEstatus(value);
  }

  estatusSeverity(value: unknown): Severidad {
    return ESTATUS[claveEstatus(value)]?.severity ?? 'secondary';
  }

  /** Total estimado (suma precio * cantidad de las partidas), calculado en el servidor. */
  getTotalEstimado(item: LiquidacionListItem): number {
    return Number(item?.totalEstimado ?? 0);
  }

  getRutaNombre(item: LiquidacionListItem): string {
    return item?.ruta?.nombre ?? item?.ruta?.numero ?? '-';
  }

  getChoferNombre(item: LiquidacionListItem): string {
    const chofer = item?.chofer;
    if (!chofer) return '-';
    return [chofer.nombre, chofer.apellidoPaterno, chofer.apellidoMaterno]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim() || chofer.nombreUsuario || '-';
  }

  displayUpdate(item: LiquidacionListItem) {
    this.router.navigate(['../actualizar', item.idLiquidacion], { relativeTo: this.route });
  }

  displayDelete(item: LiquidacionListItem) {
    this.eliminarComponent.itemDto.set({ ...(item as any) });
    this.eliminarComponent.display = true;
  }

  displayCreate() {
    this.router.navigate(['../crear'], { relativeTo: this.route });
  }

  /** PROPUESTA: registrar liquidación con el diseño de caja. */
  abrirCaja() {
    this.router.navigate(['../caja'], { relativeTo: this.route });
  }

  deleteAll() {
    // Intencionalmente vacío por ahora
  }

  private ordenar(options: FilterOption[]): FilterOption[] {
    return options.sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true, sensitivity: 'base' }));
  }

  private buildEmployeeOptions(empleados: any[]): FilterOption[] {
    return empleados
      .map((empleado) => ({
        value: String(empleado.idEmpleado),
        label: getEmpleadoNombreCompleto(empleado) || empleado.nombreUsuario || empleado.idEmpleado,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
}
