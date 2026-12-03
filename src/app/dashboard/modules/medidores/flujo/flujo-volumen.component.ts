import { DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import {
  aplicarFormatoTancol,
  cargarLogoTancol,
  DatosPdfTancol,
  dibujarDescargaTancol,
  nombreArchivoPdf,
  opcionesTablaTancol,
  PDF_ALTO_ENCABEZADO,
  PDF_COLOR,
  PDF_TOP,
  usuarioSesionPdf,
} from '@shared/utils/pdf-tancol';
import { SelectButtonModule } from 'primeng/selectbutton';
import { BitacoraMedicionApiService } from '../services/bitacora-medicion.api.service';
import { BitacoraMedicionResponseDto } from '../services/dtos/bitacora-medicion.response.dto';
import { MedidorResponseDto } from '../services/dtos/medidor.response.dto';

echarts.use([BarChart, LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

type Periodo = 'dia' | 'semana' | 'mes' | 'anio';
type Alcance = 'origen' | 'todos' | string;

const TIPOS = [
  { clave: 'POTABLE', nombre: 'Potable', color: '#0ea5e9' },
  { clave: 'PURIFICADA', nombre: 'Purificada', color: '#14b8a6' },
  { clave: 'DESMINERALIZADA', nombre: 'Desmineralizada', color: '#6366f1' },
];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

interface Cubeta {
  clave: string;
  etiqueta: string;
  porTipo: Record<string, number>;
  total: number;
}

/**
 * Gráfica del flujo de volumen registrado en las bitácoras de medición, por día, semana, mes o año.
 * Por defecto suma solo los medidores de origen (entrada al sistema): sumar padres e hijos duplicaría el agua.
 */
@Component({
  selector: 'app-flujo-volumen',
  imports: [AppPrimengModule, SelectButtonModule, FormsModule, DecimalPipe],
  templateUrl: './flujo-volumen.component.html',
  styleUrl: './flujo-volumen.component.scss',
})
export class FlujoVolumenComponent implements AfterViewInit {
  /** Medidores con su jerarquía (`medidoresHijos`). */
  readonly medidores = input.required<MedidorResponseDto[]>();

  private readonly bitacoraApi = inject(BitacoraMedicionApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lienzo = viewChild.required<ElementRef<HTMLDivElement>>('lienzo');
  private grafica?: echarts.ECharts;

  readonly periodos: { label: string; value: Periodo }[] = [
    { label: 'Diario', value: 'dia' },
    { label: 'Semanal', value: 'semana' },
    { label: 'Mensual', value: 'mes' },
    { label: 'Anual', value: 'anio' },
  ];
  readonly periodo = signal<Periodo>('dia');
  readonly alcance = signal<Alcance>('origen');
  readonly cargando = signal(true);
  readonly error = signal(false);
  private readonly bitacoras = signal<BitacoraMedicionResponseDto[]>([]);

  /** id → medidor y los ids de origen (los que no son hijos de nadie). */
  private readonly jerarquia = computed(() => {
    const porId = new Map<string, MedidorResponseDto>();
    const hijos = new Set<string>();
    const visitar = (m: MedidorResponseDto, esHijo: boolean) => {
      if (!porId.has(m.idMedidor)) porId.set(m.idMedidor, m);
      if (esHijo) hijos.add(m.idMedidor);
      for (const h of m.medidoresHijos ?? []) visitar(h, true);
    };
    for (const m of this.medidores()) visitar(m, false);
    const origen = new Set([...porId.keys()].filter((id) => !hijos.has(id)));
    return { porId, origen };
  });

  readonly opcionesAlcance = computed(() => {
    const { porId } = this.jerarquia();
    const medidores = [...porId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((m) => ({ label: m.nombre, value: m.idMedidor }));
    return [
      { label: 'Entrada al sistema (medidores de origen)', value: 'origen' },
      { label: 'Todos los medidores (duplica padres e hijos)', value: 'todos' },
      ...medidores,
    ];
  });

  readonly etiquetaAlcance = computed(() => this.opcionesAlcance().find((o) => o.value === this.alcance())?.label ?? '');
  readonly etiquetaPeriodo = computed(() => this.periodos.find((p) => p.value === this.periodo())?.label ?? '');

  /** Volumen agrupado por periodo y tipo de agua (litros). */
  readonly cubetas = computed<Cubeta[]>(() => {
    const periodo = this.periodo();
    const alcance = this.alcance();
    const { origen } = this.jerarquia();
    // Buzón 19: un medidor elegido también suma las lecturas de la cadena de medidores que reemplazó.
    const cadena = alcance !== 'origen' && alcance !== 'todos' ? this.cadenaDe(alcance) : null;
    const mapa = new Map<string, Cubeta>();
    for (const clave of this.claves(periodo)) mapa.set(clave.clave, { ...clave, porTipo: {}, total: 0 });
    for (const b of this.bitacoras()) {
      const id = b.medidor?.idMedidor;
      if (!id) continue;
      if (alcance === 'origen' && !origen.has(id)) continue;
      if (cadena && !cadena.has(id)) continue;
      const fecha = new Date(b.cratedAt);
      if (isNaN(fecha.getTime())) continue;
      const litros = b.consumo ?? b.medicionFinal - b.medicionInicial;
      if (!(litros > 0)) continue; // lecturas en cero o negativas (cambio de medidor) no cuentan como flujo
      const clave = this.claveDe(fecha, periodo);
      let cubeta = mapa.get(clave);
      if (!cubeta) {
        if (periodo !== 'anio') continue; // fuera del rango mostrado
        cubeta = { clave, etiqueta: clave, porTipo: {}, total: 0 };
        mapa.set(clave, cubeta);
      }
      const tipo = b.medidor.tipoAgua ?? 'POTABLE';
      cubeta.porTipo[tipo] = (cubeta.porTipo[tipo] ?? 0) + litros;
      cubeta.total += litros;
    }
    return [...mapa.values()].sort((a, b) => a.clave.localeCompare(b.clave));
  });

  readonly resumen = computed(() => {
    const c = this.cubetas();
    const total = c.reduce((s, x) => s + x.total, 0);
    const conDatos = c.filter((x) => x.total > 0);
    const maximo = conDatos.reduce<Cubeta | null>((m, x) => (!m || x.total > m.total ? x : m), null);
    return { total, promedio: c.length ? total / c.length : 0, maximo, periodos: c.length };
  });

  constructor() {
    this.bitacoraApi.getAllFilter('', {}).subscribe({
      next: (lista) => { this.bitacoras.set(lista ?? []); this.cargando.set(false); },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
    effect(() => this.pintar(this.cubetas()));
  }

  ngAfterViewInit(): void {
    const el = this.lienzo().nativeElement;
    this.grafica = echarts.init(el);
    this.pintar(this.cubetas());
    const ro = new ResizeObserver(() => this.grafica?.resize());
    ro.observe(el);
    this.destroyRef.onDestroy(() => { ro.disconnect(); this.grafica?.dispose(); });
  }

  /** El medidor y los que reemplazó, en cadena (A ← B ← C). */
  private cadenaDe(id: string): Set<string> {
    const { porId } = this.jerarquia();
    const ids = new Set<string>([id]);
    let actual = porId.get(id);
    while (actual?.reemplazaA?.idMedidor && !ids.has(actual.reemplazaA.idMedidor)) {
      ids.add(actual.reemplazaA.idMedidor);
      actual = porId.get(actual.reemplazaA.idMedidor);
    }
    return ids;
  }

  litrosAM3(litros: number): number {
    return litros / 1000;
  }

  /** PDF con el formato Tancol (shared/utils/pdf-tancol): «TS-Flujo de Volumen-AAAA-MM-DD.pdf». */
  async exportarPdf(): Promise<void> {
    if (!this.grafica) return;
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const C = PDF_COLOR;
    const fmt = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 0 });
    const r = this.resumen();
    const datos: DatosPdfTancol = {
      titulo: 'Flujo de volumen registrado',
      subtitulo: `${this.etiquetaPeriodo()} · ${this.etiquetaAlcance()}`,
      logo: await cargarLogoTancol(),
      usuario: usuarioSesionPdf(),
      fecha: new Date(),
    };

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const M = 14;

    // ---- Hoja 1: datos de descarga, resumen y gráfica
    let y = dibujarDescargaTancol(doc, datos);
    const kpis = [
      { etiqueta: 'Total del periodo', valor: `${fmt(r.total)} L`, nota: `${fmt(r.total / 1000)} m³` },
      { etiqueta: 'Promedio por periodo', valor: `${fmt(r.promedio)} L`, nota: `${r.periodos} periodos` },
      { etiqueta: 'Mayor volumen', valor: r.maximo ? `${fmt(r.maximo.total)} L` : '—', nota: r.maximo?.etiqueta ?? '' },
    ];
    const anchoKpi = (W - M * 2 - 8) / 3;
    kpis.forEach((k, i) => {
      const x = M + i * (anchoKpi + 4);
      doc.setFillColor(...C.fondo);
      doc.setDrawColor(...C.borde);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, y, anchoKpi, 19, 2, 2, 'FD');
      doc.setFillColor(...C.celeste);
      doc.rect(x, y, 1.05, 19, 'F');
      doc.setTextColor(...C.suave);
      doc.setFontSize(8.5);
      doc.text(k.etiqueta, x + 5, y + 6);
      doc.setTextColor(...C.marino);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(k.valor, x + 5, y + 12.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.suave);
      doc.setFontSize(8.5);
      doc.text(k.nota, x + 5, y + 17);
    });

    y += 25;
    // JPEG: la gráfica en PNG a doble resolución dejaba el PDF en ~4 MB.
    const imagen = this.grafica.getDataURL({ type: 'jpeg', pixelRatio: 2, backgroundColor: '#ffffff' });
    const altoGrafica = H - y - 16;
    doc.setDrawColor(...C.borde);
    doc.roundedRect(M, y, W - M * 2, altoGrafica, 2, 2, 'S');
    doc.addImage(imagen, 'JPEG', M + 2, y + 2, W - M * 2 - 4, altoGrafica - 4, undefined, 'FAST');

    // ---- Tabla (hojas siguientes)
    doc.addPage();
    doc.setTextColor(...C.celesteOscuro);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Detalle por periodo', M, PDF_ALTO_ENCABEZADO + 11);

    const cubetas = this.cubetas();
    const totalTipo = (clave: string) => cubetas.reduce((s, c) => s + (c.porTipo[clave] ?? 0), 0);
    autoTable(doc, opcionesTablaTancol({
      startY: PDF_TOP + 6,
      head: [['Periodo', ...TIPOS.map((t) => `${t.nombre} (L)`), 'Total (L)', 'Total (m³)']],
      body: cubetas.map((c) => [c.etiqueta, ...TIPOS.map((t) => fmt(c.porTipo[t.clave] ?? 0)), fmt(c.total), (c.total / 1000).toLocaleString('es-MX', { maximumFractionDigits: 1 })]),
      foot: [['Total', ...TIPOS.map((t) => fmt(totalTipo(t.clave))), fmt(r.total), (r.total / 1000).toLocaleString('es-MX', { maximumFractionDigits: 1 })]],
      styles: { fontSize: 9.5 },
      columnStyles: Object.fromEntries([1, 2, 3, 4, 5].map((i) => [i, { halign: 'right' }])),
      didParseCell: (celda: any) => {
        if (celda.section !== 'body' && celda.column.index > 0) celda.cell.styles.halign = 'right';
      },
    }));

    // ---- Encabezado y pie en todas las hojas
    aplicarFormatoTancol(doc, datos);
    doc.save(nombreArchivoPdf('Flujo de Volumen', datos.fecha));
  }

  private pintar(cubetas: Cubeta[]): void {
    if (!this.grafica) return;
    this.grafica.setOption(
      {
        color: TIPOS.map((t) => t.color),
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          valueFormatter: (v: unknown) => `${Number(v ?? 0).toLocaleString('es-MX', { maximumFractionDigits: 0 })} L`,
        },
        legend: { top: 0, data: [...TIPOS.map((t) => t.nombre), 'Total'] },
        grid: { left: 70, right: 24, top: 40, bottom: 56 },
        xAxis: { type: 'category', data: cubetas.map((c) => c.etiqueta), axisLabel: { rotate: cubetas.length > 14 ? 45 : 0, fontSize: 11 } },
        yAxis: {
          type: 'value',
          name: 'Litros',
          axisLabel: { formatter: (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString('es-MX', { maximumFractionDigits: 1 })} M` : v >= 1000 ? `${(v / 1000).toLocaleString('es-MX', { maximumFractionDigits: 0 })} k` : `${v}`) },
        },
        series: [
          ...TIPOS.map((t) => ({ name: t.nombre, type: 'bar', stack: 'volumen', barMaxWidth: 36, data: cubetas.map((c) => Math.round(c.porTipo[t.clave] ?? 0)) })),
          { name: 'Total', type: 'line', smooth: true, symbolSize: 6, itemStyle: { color: '#0f172a' }, lineStyle: { width: 2 }, data: cubetas.map((c) => Math.round(c.total)) },
        ],
      },
      { notMerge: true },
    );
  }

  /** Periodos que se muestran (aunque no tengan datos): 30 días, 12 semanas, 12 meses o los años con datos. */
  private claves(periodo: Periodo): { clave: string; etiqueta: string }[] {
    const hoy = new Date();
    const lista: { clave: string; etiqueta: string }[] = [];
    if (periodo === 'dia') {
      for (let i = 29; i >= 0; i--) {
        const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - i);
        lista.push({ clave: this.claveDe(d, 'dia'), etiqueta: `${d.getDate()} ${MESES[d.getMonth()]}` });
      }
    } else if (periodo === 'semana') {
      const lunes = this.lunesDe(hoy);
      for (let i = 11; i >= 0; i--) {
        const d = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() - i * 7);
        lista.push({ clave: this.claveDe(d, 'semana'), etiqueta: `Sem. ${d.getDate()} ${MESES[d.getMonth()]}` });
      }
    } else if (periodo === 'mes') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
        lista.push({ clave: this.claveDe(d, 'mes'), etiqueta: `${MESES[d.getMonth()]} ${d.getFullYear()}` });
      }
    }
    return lista;
  }

  private claveDe(fecha: Date, periodo: Periodo): string {
    const p = (n: number) => String(n).padStart(2, '0');
    if (periodo === 'anio') return `${fecha.getFullYear()}`;
    if (periodo === 'mes') return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}`;
    const d = periodo === 'semana' ? this.lunesDe(fecha) : fecha;
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  private lunesDe(fecha: Date): Date {
    const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    const dia = (d.getDay() + 6) % 7; // lunes = 0
    d.setDate(d.getDate() - dia);
    return d;
  }
}
