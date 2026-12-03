import { PreferenciasService } from '@core/services/preferencias.service';
import { ConteoEfectivoDto } from '../services/dtos/liquidacion.dto';
import { CuadreProductoDto } from '../services/liquidacion.api.service';
import { CommonModule } from '@angular/common';
import { inject } from '@angular/core';
import { Component, DoCheck, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LiquidacionListItem } from '../services/dtos/liquidacion.response.dto';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { AppSharedModule } from '@shared/app-shared.module';
import { MessageErrorComponent } from '@shared/components/message-error/message-error.component';
import { MiniaturaComponent } from '@shared/components/miniatura/miniatura.component';
import { NoNegativosDirective } from '@shared/directive/noNegativos.directive';
import { FormCuentasComponent } from '../../cuentas/form/form.component';
import { FormComponent, PartidaLiquidacion } from '../form/form.component';

/**
 * PROPUESTA · Liquidación estilo caja de supermercado.
 *
 * Hereda TODA la lógica del formulario actual (`FormComponent`): precios por cliente, folios consecutivos,
 * descuentos por cuentas, alta rápida de cliente, resumen del chofer, avisos en vivo y totales.
 * Solo cambia la forma de capturar: a la izquierda se arma una partida y a la derecha está el carrito.
 * El formulario actual no se modifica.
 */
@Component({
  selector: 'app-liquidacion-caja',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AppPrimengModule,
    AppSharedModule,
    MessageErrorComponent,
    NoNegativosDirective,
    FormCuentasComponent,
    MiniaturaComponent,
  ],
  templateUrl: './caja-form.component.html',
  styleUrl: './caja-form.component.scss',
})
export class CajaFormComponent extends FormComponent implements DoCheck, OnDestroy {
  @Output() liquidar = new EventEmitter<void>();
  @Output() guardarBorrador = new EventEmitter<void>();
  /** Solo en una liquidación abierta (no en una nueva). */
  @Output() cancelarLiquidacion = new EventEmitter<void>();
  /** Estatus de la liquidación abierta (vacío en una nueva). */
  @Input() estadoLiquidacion = '';
  /** Folio de la liquidación abierta. */
  @Input() folioLiquidacion = '';

  private readonly router = inject(Router);
  private readonly preferencias = inject(PreferenciasService);

  // ===== Pantalla completa (modo punto de venta) =====
  /** Se conserva al pasar de una liquidación a otra dentro de la caja. */
  private static modoCompleto = false;
  pantallaCompleta = CajaFormComponent.modoCompleto;

  alternarPantallaCompleta(): void {
    this.ponerPantallaCompleta(!this.pantallaCompleta);
  }

  private ponerPantallaCompleta(activa: boolean, recordar = true): void {
    this.pantallaCompleta = activa;
    if (recordar) CajaFormComponent.modoCompleto = activa;
    document.body.classList.toggle('tc-caja-completa', activa);
    this.medirAlto();
    try {
      if (activa && !document.fullscreenElement) void document.documentElement.requestFullscreen?.();
      if (!activa && document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      /* sin API de pantalla completa: basta con ocultar menús y barras */
    }
  }

  /** Esc o el gesto del navegador salen de pantalla completa: se quita también el modo caja completa. */
  @HostListener('document:fullscreenchange')
  alCambiarPantallaCompleta(): void {
    if (!document.fullscreenElement && this.pantallaCompleta) this.ponerPantallaCompleta(false);
    this.medirAlto();
  }

  // ===== Una sola pantalla: sin scroll mientras las secciones plegables estén cerradas =====
  /** «Más datos»: fecha, bloque de nota y personal. La ruta y su resumen siempre están a la vista. */
  datosAbiertos = false;
  totalizadorAbierto = false;
  cuadreAbierto = false;
  repartoAbierto = false;
  /** Alto disponible para la caja (px); null = la página crece y hace scroll como antes. */
  altoCaja: number | null = null;
  @ViewChild('cajaEl') private cajaEl?: ElementRef<HTMLElement>;
  private medicion: ReturnType<typeof setTimeout> | undefined;

  /** Con todo plegado la caja ocupa la pantalla; al desplegar algo vuelve el scroll de la página. */
  get todoPlegado(): boolean {
    return !this.datosAbiertos && !this.totalizadorAbierto && !this.repartoAbierto && !this.cuadreAbierto;
  }

  alternarDatos(): void {
    this.datosAbiertos = !this.datosAbiertos;
    this.medirAlto();
  }

  alPlegar(seccion: 'totalizador' | 'reparto' | 'cuadre', abierto: boolean): void {
    if (seccion === 'totalizador') this.totalizadorAbierto = abierto;
    else if (seccion === 'cuadre') this.cuadreAbierto = abierto;
    else this.repartoAbierto = abierto;
    this.medirAlto();
  }

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    this.medirAlto();
  }

  @HostListener('window:resize')
  medirAlto(): void {
    clearTimeout(this.medicion);
    // Después de pintar (setTimeout: también corre con la pestaña en segundo plano).
    this.medicion = setTimeout(() => {
      const el = this.cajaEl?.nativeElement;
      // En pantallas angostas (el listado de productos pasa arriba) o bajas, o con algo desplegado, la página hace scroll normal.
      if (!el || !this.todoPlegado || window.innerWidth < 1200 || window.innerHeight < 640) {
        this.altoCaja = null;
        return;
      }
      // Posición de la caja como si el contenedor no estuviera desplazado.
      const contenedor = this.contenedorConScroll(el);
      const arriba = el.getBoundingClientRect().top + (contenedor ? contenedor.scrollTop : window.scrollY);
      const margenAbajo = contenedor ? parseFloat(getComputedStyle(contenedor).paddingBottom) || 0 : 0;
      this.altoCaja = Math.max(420, Math.floor(window.innerHeight - arriba - margenAbajo - 8));
    });
  }

  private contenedorConScroll(el: HTMLElement): HTMLElement | null {
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
    }
    return null;
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.actualizarHora();
    this.reloj = setInterval(() => this.actualizarHora(), 30000);
    if (CajaFormComponent.modoCompleto) document.body.classList.add('tc-caja-completa');
  }

  ngOnDestroy(): void {
    // Al salir de la caja se quitan las clases; si se abre otra liquidación en la caja, ngOnInit las vuelve a poner.
    clearTimeout(this.medicion);
    clearInterval(this.reloj);
    clearTimeout(this.resaltadaTimer);
    clearTimeout(this.atajoPendiente);
    document.body.classList.remove('tc-caja-completa');
    if (!this.router.url.includes('/liquidacion/caja')) {
      CajaFormComponent.modoCompleto = false;
      try { if (document.fullscreenElement) void document.exitFullscreen?.(); } catch { /* nada */ }
    }
  }

  /** Resumen de «Más datos» para la barra plegada. */
  get resumenDatos(): { fecha: string; bloque: string; personal: string } {
    const f = this.formulario?.get('fecha')?.value as Date | string | null;
    const fecha = f ? new Date(f).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const bloque = String(this.formulario?.get('bloqueNota')?.value ?? '').trim();
    const chofer = this.listadoChoferes?.[0];
    const ayudantes = (this.listadoChoferes ?? []).reduce((n, c) => n + (c.ayudantes?.filter((a: any) => a?.id).length ?? 0), 0);
    const nombre = chofer?.id ? this.nombreEmpleado(chofer.id) : '';
    const personal = nombre ? `${nombre}${ayudantes ? ` + ${ayudantes} ayudante${ayudantes === 1 ? '' : 's'}` : ''}` : '';
    return { fecha, bloque, personal };
  }

  fechaLista(valor: string | null | undefined): string {
    if (!valor) return '';
    return new Date(valor).toLocaleString('es-MX', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  // ===== Abrir liquidaciones pendientes (incluye las de la bitácora de ventas) =====
  mostrarPendientes = false;
  cargandoPendientes = false;
  pendientes: LiquidacionListItem[] = [];

  abrirPendientes(): void {
    this.mostrarPendientes = true;
    this.cargandoPendientes = true;
    const hoy = new Date();
    const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7));
    const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
    const ymd = (d: Date) => d.toLocaleDateString('en-CA');
    this.liquidacionApiService
      .getPage({ page: 1, pageSize: 200, filters: { estatus: 'PENDIENTE,BORRADOR', fecha: `${ymd(lunes)}..${ymd(domingo)}` }, sort: null })
      .subscribe({
        next: (resp) => {
          this.pendientes = resp?.items ?? [];
          this.cargandoPendientes = false;
        },
        error: () => {
          this.pendientes = [];
          this.cargandoPendientes = false;
        },
      });
  }

  nombreChoferLista(l: LiquidacionListItem): string {
    const c = l?.chofer;
    return c ? [c.nombre, c.apellidoPaterno, c.apellidoMaterno].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() : '—';
  }

  /** Abre una liquidación en la caja (la ruta conserva el modo pantalla completa). */
  abrirEnCaja(id: string | null): void {
    this.mostrarPendientes = false;
    const base = this.router.url.replace(/\/liquidacion\/.*$/, '/liquidacion/caja');
    void this.router.navigateByUrl(id ? `${base}/${id}` : base);
  }

  /** Partida que se está armando a la izquierda (nueva o copia de una del carrito). */
  activa: PartidaLiquidacion | null = null;
  /** Partida original del carrito cuando se está editando. */
  private original: PartidaLiquidacion | null = null;
  /** Campos que el usuario ya eligió en la partida activa (para no pisarlos con los predeterminados). */
  private tocados = new Set<string>();
  erroresActiva: Record<string, string> = {};
  porQuitar: PartidaLiquidacion | null = null;
  mostrarAvisos = false;
  /** Ventana de «Cuentas (descuentos)». */
  mostrarCuentas = false;

  esEditada(p: PartidaLiquidacion): boolean {
    return this.original === p;
  }

  get editando(): boolean {
    return !!this.original;
  }

  ngDoCheck(): void {
    if (this.formulario) this.revisarCuadre();
    if (this.readonly || !this.formulario) return;
    if (!this.activa) {
      if (!this.listaFormaPago?.length) return;
      this.activa = this.createBlankPartida();
      this.tocados.clear();
    }
    // Los catálogos llegan después: completa los predeterminados (Público general, concepto PG, producto de la ruta).
    if (!this.editando) this.completarPredeterminados();
  }

  private completarPredeterminados(): void {
    const a = this.activa!;
    let cambioPrecio = false;
    if (!a.cliente && !this.tocados.has('cliente')) {
      const id = this.getDefaultClienteId();
      if (id) { a.cliente = id; cambioPrecio = true; }
    }
    if (!a.conceptoVenta && !this.tocados.has('concepto')) {
      const id = this.getDefaultConceptoVentaId();
      if (id) a.conceptoVenta = id;
    }
    // El último folio del bloque llega después: mientras no lo cambien a mano, sigue al consecutivo.
    if (!this.tocados.has('folio')) {
      const siguiente = this.isFolioDisabledPartida(a) ? null : this.getSiguienteFolio();
      if (a.folio !== siguiente) a.folio = siguiente;
    }
    if (cambioPrecio && this.listaProductos.length) this.setPrecioProducto(a);
  }

  // ===== Captura de la partida activa =====

  elegirProducto(id: string): void {
    if (!this.activa || this.checkCancelado(this.activa)) return;
    this.tocados.add('producto');
    this.activa.producto = id;
    // Como en caja: al elegir el producto ya cuenta una pieza, para verlo en la venta total.
    if (!(Number(this.activa.cantidad) > 0)) this.activa.cantidad = 1;
    this.setPrecioProducto(this.activa);
    this.limpiarError('producto');
  }

  alCambiarCliente(): void {
    this.tocados.add('cliente');
    this.revisarCredito();
    this.setPrecioProducto(this.activa!);
    this.limpiarError('cliente');
  }

  alCambiarConcepto(): void {
    this.tocados.add('concepto');
    this.changeConceptoVenta(this.activa!);
    this.limpiarError('conceptoVenta');
  }

  elegirFormaPago(code: string): void {
    if (!this.activa) return;
    this.activa.formaPago = code;
    this.changeFormaPago(this.activa);
    this.revisarCredito();
    this.limpiarError('formaPago');
  }

  cambiarCantidad(delta: number): void {
    if (!this.activa) return;
    this.activa.cantidad = Math.max(0, Number(this.activa.cantidad || 0) + delta);
    this.alCambiarImporte();
  }

  alCambiarFolio(): void {
    this.tocados.add('folio');
  }

  alCambiarImporte(): void {
    this.calcularImporte(this.activa!);
    this.limpiarError('cantidad');
    this.limpiarError('precio');
  }

  // ===== 1. La ruta primero (pantalla inicial) =====
  filtroRuta = '';

  /** Nueva liquidación sin ruta: la caja muestra solo la elección de ruta. */
  get sinRuta(): boolean {
    return !this.readonly && !!this.formulario && !this.formulario.get('idRuta')?.value;
  }

  get rutasInicio() {
    const buscado = this.normalizarTexto(this.filtroRuta);
    return [...(this.rutasData ?? [])]
      .filter((r) => r?.enabled !== false)
      .filter((r) => !buscado || this.normalizarTexto(`${r.nombre} ${r.numero} ${r.vehiculosBase?.nombre ?? ''}`).includes(buscado))
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es', { numeric: true }));
  }

  elegirRuta(id: string): void {
    if (!id) return;
    this.formulario.patchValue({ idRuta: id });
    this.formulario.get('idRuta')?.markAsDirty();
    this.changeRuta();
    this.medirAlto();
    // El cliente es lo primero: si no hay uno predeterminado (Público general), se abre el selector.
    setTimeout(() => { if (!this.activa?.cliente) this.abrirCliente(); }, 300);
  }

  /** Enter en la búsqueda de rutas elige la primera. */
  elegirPrimeraRuta(event: Event): void {
    event.preventDefault();
    const primera = this.rutasInicio[0];
    if (primera) this.elegirRuta(primera.id);
  }

  private normalizarTexto(texto: unknown): string {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  }

  // ===== 8. Modo kiosko: barra con ruta, chofer, fecha y hora =====
  horaActual = '';
  private reloj: ReturnType<typeof setInterval> | undefined;

  private actualizarHora(): void {
    this.horaActual = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }

  get nombreRutaActual(): string {
    return this.etiqueta(this.listaRutas, this.formulario?.get('idRuta')?.value);
  }

  // ===== 3. El cliente primero =====
  /** Clientes de esta liquidación primero, luego los de la ruta y al final el resto. */
  get clientesOrdenados() {
    const usados = new Set((this.listaPartidas ?? []).map((p) => String(p.cliente)));
    const ruta = String(this.formulario?.get('idRuta')?.value ?? '');
    const rango = (c: any) => (usados.has(String(c.value)) ? 0 : ruta && String(c.data?.idRuta ?? '') === ruta ? 1 : 2);
    return [...(this.listaClientes ?? [])].sort((a, b) => rango(a) - rango(b));
  }

  esClienteDeRuta(opcion: any): boolean {
    const ruta = String(this.formulario?.get('idRuta')?.value ?? '');
    return !!ruta && String(opcion?.data?.idRuta ?? '') === ruta;
  }

  elegirPublicoGeneral(): void {
    const id = this.getDefaultClienteId();
    if (!id || !this.activa) return;
    this.activa.cliente = id;
    this.alCambiarCliente();
  }

  abrirCliente(): void {
    const sel: any = (this as any).selCliente;
    try { sel?.show?.(); sel?.focus?.(); } catch { /* sin selector visible */ }
  }

  // ===== Crédito del cliente (Buzón 22.3): aviso, no bloquea =====
  credito: { cliente: string; limite: number | null; saldo: number; disponible: number | null; vencido: number } | null = null;
  private creditoPedido = '';

  /** Al vender a crédito, trae el crédito del cliente (una vez por cliente). */
  revisarCredito(): void {
    const a = this.activa;
    if (!a?.cliente || a.formaPago !== 'CREDITO' || this.readonly) return;
    if (this.creditoPedido === a.cliente) return;
    this.creditoPedido = a.cliente;
    this.credito = null;
    const cliente = a.cliente;
    this.ClienteApiService.getCredito(cliente).subscribe({
      next: (r) => { if (this.activa?.cliente === cliente) this.credito = { cliente, ...r }; },
      error: () => { this.creditoPedido = ''; },
    });
  }

  /** Lo vendido a crédito a este cliente en el carrito. */
  get creditoEnCarrito(): number {
    const cliente = this.activa?.cliente;
    return (this.listaPartidas ?? [])
      .filter((p) => p.cliente === cliente && p.formaPago === 'CREDITO' && !this.esPartidaCancelada(p))
      .reduce((t, p) => t + (Number(p.importe) || 0), 0);
  }

  get mostrarCredito(): boolean {
    return !!this.credito && this.activa?.formaPago === 'CREDITO' && this.credito.cliente === this.activa?.cliente;
  }

  /** Aviso cuando hay saldo vencido o la venta supera el disponible. */
  get avisoCredito(): string {
    if (!this.mostrarCredito || !this.credito) return '';
    const dinero = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
    const partes: string[] = [];
    if (this.credito.vencido > 0) partes.push(`tiene ${dinero(this.credito.vencido)} vencido`);
    if (this.credito.disponible != null && this.creditoEnCarrito > this.credito.disponible) {
      partes.push(`esta venta supera su crédito disponible por ${dinero(this.creditoEnCarrito - this.credito.disponible)}`);
    }
    return partes.length ? `El cliente ${partes.join(' y ')}.` : '';
  }

  // ===== 2. Tocar un producto lo agrega al carrito =====
  /** Última línea agregada: si se toca el mismo producto con el mismo cliente y pago, suma una pieza. */
  private ultimaAgregada: PartidaLiquidacion | null = null;
  /** Línea recién agregada o modificada (se ilumina un momento). */
  resaltada: PartidaLiquidacion | null = null;
  private resaltadaTimer: ReturnType<typeof setTimeout> | undefined;

  get siguienteFolioNota(): number | null {
    return this.activa && this.isFolioDisabledPartida(this.activa) ? null : this.getSiguienteFolio();
  }

  tocarProducto(id: string): void {
    if (this.readonly || !this.activa || this.sinRuta) return;
    if (this.editando) {
      this.elegirProducto(id);
      return;
    }
    if (!this.validarContexto()) return;
    const a = this.activa;
    const u = this.ultimaAgregada;
    const mismaVenta = (p: PartidaLiquidacion) =>
      p.producto === id && p.cliente === a.cliente && p.conceptoVenta === a.conceptoVenta &&
      p.formaPago === a.formaPago && !!p.factura === !!a.factura && !this.esPartidaCancelada(p);
    if (u && this.listaPartidas.includes(u) && mismaVenta(u)) {
      u.cantidad = Number(u.cantidad || 0) + 1;
      this.calcularImporte(u);
      this.trasCambioCarrito(u);
      return;
    }
    const nueva = this.createBlankPartida();
    Object.assign(nueva, {
      cliente: a.cliente,
      conceptoVenta: a.conceptoVenta,
      formaPago: a.formaPago,
      factura: !!a.factura,
      descuento: Number(a.descuento) || 0,
      producto: id,
      cantidad: 1,
      precio: this.precioProducto(id) ?? 0,
    });
    if (this.isFolioDisabledPartida(nueva)) nueva.folio = null;
    this.calcularImporte(nueva);
    this.listaPartidas = [...this.listaPartidas, nueva];
    this.notaUpdate = nueva.folio ?? this.notaUpdate;
    this.ultimaAgregada = nueva;
    // Precio especial del cliente (llega del servidor y actualiza el importe).
    this.setPrecioProducto(nueva);
    this.trasCambioCarrito(nueva);
  }

  /** Cantidad con − / + en la línea del carrito (mínimo 1; para quitarla está la ✕). */
  cambiarCantidadLinea(p: PartidaLiquidacion, delta: number): void {
    if (this.readonly || this.checkCancelado(p)) return;
    const n = Math.max(1, Number(p.cantidad || 0) + delta);
    if (n === Number(p.cantidad)) return;
    p.cantidad = n;
    this.calcularImporte(p);
    this.trasCambioCarrito(p);
  }

  fijarCantidadLinea(p: PartidaLiquidacion, valor: unknown): void {
    const n = Math.max(1, Math.floor(Number(valor) || 1));
    p.cantidad = n;
    this.calcularImporte(p);
    this.trasCambioCarrito(p);
  }

  private trasCambioCarrito(p: PartidaLiquidacion): void {
    this.renumerarFoliosPartidas();
    this.validarFoliosPorOrden();
    this.updateVentaChofer();
    this.partidaChanged.emit();
    this.avisoPendiente = '';
    this.resaltar(p);
  }

  private resaltar(p: PartidaLiquidacion): void {
    this.resaltada = p;
    clearTimeout(this.resaltadaTimer);
    this.resaltadaTimer = setTimeout(() => (this.resaltada = null), 1200);
    // El carrito baja hasta la línea.
    setTimeout(() => {
      const i = this.listaPartidas.indexOf(p);
      document.getElementById(`caja-linea-${i}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  /** Antes de tocar un producto: cliente, concepto y forma de pago de la venta. */
  private validarContexto(): boolean {
    const a = this.activa!;
    const e: Record<string, string> = {};
    if (!a.cliente) e['cliente'] = 'Elige el cliente antes del producto';
    if (!a.conceptoVenta) e['conceptoVenta'] = 'Elige el concepto de venta';
    if (!a.formaPago) e['formaPago'] = 'Elige la forma de pago';
    this.erroresActiva = e;
    if (e['cliente']) this.abrirCliente();
    return Object.keys(e).length === 0;
  }

  // ===== 6. Teclado y lector de código de barras =====
  @ViewChild('buscarProducto') private buscarProductoRef?: ElementRef<HTMLInputElement>;
  private bufferEscaner = '';
  private ultimaTecla = 0;
  private atajoPendiente: ReturnType<typeof setTimeout> | undefined;

  @HostListener('document:keydown', ['$event'])
  alTeclear(e: KeyboardEvent): void {
    if (this.readonly || !this.formulario || document.querySelector('.p-dialog-mask')) return;
    const destino = e.target as HTMLElement | null;
    const enCampo = !!destino?.closest('input, textarea, select, [contenteditable="true"], .p-select-overlay, .p-datepicker');
    if (e.key === 'F2') { e.preventDefault(); this.buscarProductoRef?.nativeElement.focus(); return; }
    if (e.key === 'F3') { e.preventDefault(); this.abrirCliente(); return; }
    if (e.key === 'F9') { e.preventDefault(); this.pedirLiquidar(); return; }
    if (e.key === 'Escape' && this.editando && !enCampo) { this.cancelarEdicion(); return; }
    if (enCampo || this.sinRuta || e.ctrlKey || e.metaKey || e.altKey) return;

    // Lector de códigos: teclea muy rápido y termina con Enter.
    const ahora = Date.now();
    const rapido = ahora - this.ultimaTecla < 50;
    if (e.key === 'Enter') {
      if (this.bufferEscaner.length >= 3) {
        e.preventDefault();
        clearTimeout(this.atajoPendiente);
        this.escanear(this.bufferEscaner);
      }
      this.bufferEscaner = '';
      return;
    }
    if (e.key.length !== 1) return;
    this.bufferEscaner = rapido ? this.bufferEscaner + e.key : e.key;
    this.ultimaTecla = ahora;
    if (rapido) { clearTimeout(this.atajoPendiente); return; }

    // Atajos de una tecla (se esperan 90 ms por si es el lector de códigos).
    const tecla = e.key;
    if (/^[1-9]$/.test(tecla) || tecla === '+' || tecla === '-') {
      clearTimeout(this.atajoPendiente);
      this.atajoPendiente = setTimeout(() => {
        if (this.bufferEscaner.length > 1) return;
        if (tecla === '+' || tecla === '-') {
          const ultima = this.ultimaAgregada ?? this.listaPartidas[this.listaPartidas.length - 1];
          if (ultima) this.cambiarCantidadLinea(ultima, tecla === '+' ? 1 : -1);
          return;
        }
        const destacados = this.productosOrdenados.filter((p) => this.esDestacado(p.value));
        const prod = destacados[Number(tecla) - 1];
        if (prod) this.tocarProducto(prod.value);
      }, 90);
    }
  }

  /** Busca el producto por código de barras (Buzón 22.1), alias, nombre o id; si existe, lo agrega como un toque. */
  private escanear(codigo: string): void {
    const buscado = this.normalizarTexto(codigo);
    const lista = this.listaProductos ?? [];
    const prod =
      lista.find((p) => this.normalizarTexto(p.codigoBarras) === buscado) ??
      lista.find((p) => [p.alias, p.label, p.value].some((v) => this.normalizarTexto(v) === buscado));
    if (prod) {
      this.tocarProducto(prod.value);
    } else {
      this.messageService.add({ key: 'top-right', severity: 'warn', summary: 'Código no encontrado', detail: `«${codigo}» no corresponde a ningún producto.`, life: 4000 });
    }
  }

  // ===== 9. Conteo de efectivo (cierre de caja) =====
  mostrarConteo = false;
  readonly denominaciones = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5];
  conteo: Record<string, number | null> = {};

  get totalContado(): number {
    return this.denominaciones.reduce((t, d) => t + d * (Number(this.conteo[String(d)]) || 0), 0);
  }

  get diferenciaConteo(): number {
    return Math.round((this.totalContado - Number(this.totalesBarra?.neto || 0)) * 100) / 100;
  }

  limpiarConteo(): void {
    this.conteo = {};
  }

  /** Se envía con la liquidación solo si se contó algo (Buzón 22.4). */
  override conteoParaGuardar(): ConteoEfectivoDto | undefined {
    const denominaciones: Record<string, number> = {};
    for (const d of this.denominaciones) {
      const n = Math.floor(Number(this.conteo[String(d)]) || 0);
      if (n > 0) denominaciones[String(d)] = n;
    }
    if (!Object.keys(denominaciones).length) return undefined;
    return { denominaciones, total: this.totalContado, diferencia: this.diferenciaConteo };
  }

  override cargarConteo(conteo: { denominaciones: Record<string, number> } | null | undefined): void {
    this.conteo = { ...(conteo?.denominaciones ?? {}) };
  }

  // ===== Cuadre en vivo (Buzón 22.2): salida − regreso − mermas contra lo vendido =====
  cuadre: CuadreProductoDto[] | null = null;
  /** El servidor no respondió el cuadre (p. ej. aún no publicado). */
  cuadreError = false;
  private cuadrePedido = '';

  /** Pide el cuadre al cambiar la ruta o la fecha. */
  private revisarCuadre(): void {
    const v = this.formulario?.getRawValue?.();
    const f = v?.fecha ? new Date(v.fecha) : null;
    if (!v?.idRuta || !f || isNaN(f.getTime())) return;
    const fecha = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
    const clave = `${v.idRuta}|${fecha}`;
    if (clave === this.cuadrePedido) return;
    this.cuadrePedido = clave;
    this.cuadre = null;
    this.cuadreError = false;
    this.liquidacionApiService.getCuadre(v.idRuta, fecha).subscribe({
      next: (r) => { if (this.cuadrePedido === clave) this.cuadre = r?.productos ?? []; },
      error: () => { if (this.cuadrePedido === clave) { this.cuadre = []; this.cuadreError = true; } },
    });
  }

  /** Filas del cuadre con lo vendido en el carrito. */
  get filasCuadre() {
    const vendido = new Map<string, number>();
    for (const p of this.listaPartidas ?? []) {
      if (!p.producto || this.esPartidaCancelada(p)) continue;
      vendido.set(p.producto, (vendido.get(p.producto) ?? 0) + (Number(p.cantidad) || 0));
    }
    return (this.cuadre ?? []).map((c) => {
      const esperado = (Number(c.salida) || 0) - (Number(c.regreso) || 0) - (Number(c.mermas) || 0);
      const vend = vendido.get(c.idProducto) ?? 0;
      return { ...c, esperado, vendido: vend, diferencia: esperado - vend };
    });
  }

  get productosSinCuadrar(): number {
    return this.filasCuadre.filter((f) => f.diferencia !== 0).length;
  }

  // ===== Productos destacados (se guardan en este navegador) =====

  private static readonly CLAVE_DESTACADOS = 'tancol-liquidacion-caja-destacados';
  private destacados = new Set<string>(CajaFormComponent.leerDestacados());

  private static leerDestacados(): string[] {
    try {
      const valor = JSON.parse(localStorage.getItem(CajaFormComponent.CLAVE_DESTACADOS) ?? '[]');
      return Array.isArray(valor) ? valor.map(String) : [];
    } catch {
      return [];
    }
  }

  esDestacado(id: string): boolean {
    return this.destacados.has(String(id));
  }

  alternarDestacado(id: string): void {
    const clave = String(id);
    if (this.destacados.has(clave)) this.destacados.delete(clave);
    else this.destacados.add(clave);
    this.destacados = new Set(this.destacados);
    try {
      localStorage.setItem(CajaFormComponent.CLAVE_DESTACADOS, JSON.stringify([...this.destacados]));
      this.preferencias.alCambiar();
    } catch {
      /* sin almacenamiento: el destacado dura mientras la pantalla esté abierta */
    }
  }

  /** Número de tecla (1–9) del producto destacado. */
  destacadoIndice(id: string): number {
    return this.productosOrdenados.filter((p) => this.esDestacado(p.value)).findIndex((p) => p.value === id) + 1;
  }

  /** Destacados primero (en el orden del catálogo) y luego el resto. */
  get productosOrdenados() {
    const lista = this.listaProductos || [];
    return [...lista.filter((p) => this.esDestacado(p.value)), ...lista.filter((p) => !this.esDestacado(p.value))];
  }

  /** Búsqueda del listado fijo de productos (izquierda). */
  filtroProducto = '';

  get productosListado() {
    const buscado = this.filtroProducto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    if (!buscado) return this.productosOrdenados;
    return this.productosOrdenados.filter((p) =>
      String(p.label ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(buscado) ||
      (!!p.codigoBarras && String(p.codigoBarras).toLowerCase() === buscado)
    );
  }

  /** Enter en la búsqueda elige el primer producto de la lista. */
  elegirPrimerProducto(event: Event): void {
    event.preventDefault();
    const primero = this.productosListado[0];
    if (primero) this.tocarProducto(primero.value);
  }

  /** Hay una partida capturada a la izquierda con cantidad (aún no está en el carrito). */
  get hayCaptura(): boolean {
    // Tocar un producto lo agrega directo al carrito: no queda nada «en captura».
    return false;
  }

  /** Lo que la partida en captura suma (o cambia, si se edita una) a la venta total. */
  get importeEnCaptura(): number {
    if (this.readonly || !this.activa) return 0;
    const importe = Number(this.activa.importe) || 0;
    if (this.original) return importe - (Number(this.original.importe) || 0);
    return this.hayCaptura ? importe : 0;
  }

  /** Venta total del carrito más la partida en captura (se ve antes de agregarla). */
  get totalVentaConCaptura(): number {
    return this.totalVenta + this.importeEnCaptura;
  }

  precioProducto(id: string): number | null {
    return this.listaProductos.find((p) => p.value === id)?.price ?? null;
  }

  etiqueta(lista: { label: string; value: any }[], valor: any): string {
    return lista.find((o) => String(o.value) === String(valor))?.label ?? '';
  }

  formaPagoLabel(code: string): string {
    return this.listaFormaPago.find((f) => f.code === code)?.name ?? code ?? '';
  }

  /** Mismas reglas que «Liquidar» (validarPartidas) más precio ≥ descuento. */
  private validarActiva(): boolean {
    const a = this.activa!;
    const e: Record<string, string> = {};
    if (!this.checkCancelado(a)) {
      if (!a.conceptoVenta) e['conceptoVenta'] = 'Elige el concepto de venta';
      if (!a.cliente) e['cliente'] = 'Elige un cliente';
      if (!a.producto) e['producto'] = 'Elige un producto';
      if (!(Number(a.cantidad) > 0)) e['cantidad'] = 'La cantidad debe ser mayor a 0';
      if (!(Number(a.precio) > 0)) e['precio'] = 'El precio debe ser mayor a 0';
      if (Number(a.precio || 0) < Number(a.descuento || 0)) e['precio'] = 'El precio no puede ser menor que el descuento';
      if (!a.formaPago) e['formaPago'] = 'Elige la forma de pago';
    }
    this.erroresActiva = e;
    return Object.keys(e).length === 0;
  }

  private limpiarError(campo: string): void {
    if (this.erroresActiva[campo]) {
      const { [campo]: _, ...resto } = this.erroresActiva;
      this.erroresActiva = resto;
    }
  }

  /** Folio de la partida activa repetido en el carrito. */
  get folioActivaRepetido(): boolean {
    const f = Number(this.activa?.folio);
    if (!Number.isFinite(f) || f <= 0) return false;
    return (this.listaPartidas || []).some((p) => p !== this.original && Number(p.folio) === f && !this.esPartidaCancelada(p));
  }

  /** Agrega la partida al carrito (o guarda los cambios si se está editando). */
  agregar(): void {
    if (this.readonly || !this.activa) return;
    if (!this.validarActiva()) return;
    const base = this.activa;

    if (this.original) {
      Object.assign(this.original, base, { hasError: false, errores: {} });
      this.original = null;
    } else {
      this.listaPartidas = [...this.listaPartidas, base];
      this.notaUpdate = base.folio ?? this.notaUpdate;
    }
    this.renumerarFoliosPartidas();
    this.validarFoliosPorOrden();
    this.updateVentaChofer();
    this.partidaChanged.emit();

    // Siguiente partida: repite cliente, concepto, producto, precio y forma de pago (como en caja).
    const siguiente = this.createBlankPartida();
    siguiente.cliente = base.cliente;
    siguiente.conceptoVenta = base.conceptoVenta;
    siguiente.producto = base.producto;
    siguiente.precio = base.precio;
    siguiente.formaPago = base.formaPago;
    siguiente.descuento = base.descuento;
    siguiente.cantidad = 0;
    siguiente.importe = 0;
    if (this.isFolioDisabledPartida(siguiente)) siguiente.folio = null;
    // Si repite tarjeta como forma de pago, también lleva «Factura» marcada.
    if (this.esPagoConTarjeta(siguiente.formaPago) && !this.checkFacturaDisabled(siguiente)) siguiente.factura = true;
    this.activa = siguiente;
    this.tocados = new Set(['cliente', 'concepto', 'producto']);
    this.erroresActiva = {};
    this.avisoPendiente = '';
  }

  editar(p: PartidaLiquidacion): void {
    if (this.readonly) return;
    this.original = p;
    this.activa = { ...p, errores: { ...(p.errores ?? {}) } };
    this.tocados = new Set(['cliente', 'concepto', 'producto']);
    this.erroresActiva = {};
    this.porQuitar = null;
  }

  /** Limpia la captura (al abrir otra liquidación en la misma pantalla o al recargarla). */
  reiniciarCaptura(): void {
    this.ultimaAgregada = null;
    this.filtroRuta = '';
    this.original = null;
    this.activa = null;
    this.tocados = new Set<string>();
    this.porQuitar = null;
    this.erroresActiva = {};
    this.avisoPendiente = '';
  }

  cancelarEdicion(): void {
    this.avisoPendiente = '';
    this.original = null;
    this.activa = null; // ngDoCheck arma una nueva con los predeterminados
    this.erroresActiva = {};
  }

  /** Primer clic marca la partida; el segundo la quita. */
  quitar(p: PartidaLiquidacion): void {
    if (this.readonly) return;
    if (this.ultimaAgregada === p && this.porQuitar === p) this.ultimaAgregada = null;
    if (this.porQuitar !== p) {
      this.porQuitar = p;
      return;
    }
    if (this.original === p) this.cancelarEdicion();
    this.listaSeleccionada = [p];
    this.eliminarPartida();
    this.porQuitar = null;
    this.partidaChanged.emit();
  }

  tieneProblema(p: PartidaLiquidacion): boolean {
    return !!p.hasError || this.esFolioRepetido(p) || !!p.errores?.['folio'] || !!p.errores?.['precio'];
  }

  textoProblema(p: PartidaLiquidacion): string {
    if (this.esFolioRepetido(p)) return 'Folio repetido';
    const errores = Object.values(p.errores ?? {});
    return errores[0] ?? '';
  }

  /** Aviso cuando hay una partida capturada a la izquierda que no está en el carrito. */
  avisoPendiente = '';

  private partidaSinAgregar(): string {
    if (this.editando) return 'Estás editando una partida: guarda los cambios o cancela la edición.';
    return '';
  }

  /** «Liquidar» del carrito: no deja fuera una partida capturada; luego sigue el flujo original (guardar()). */
  pedirLiquidar(): void {
    // Si faltan datos de la liquidación (fecha, bloque, turno…), se despliegan para ver qué corregir.
    if (this.formulario.invalid && !this.datosAbiertos) this.alternarDatos();
    this.avisoPendiente = this.partidaSinAgregar();
    if (!this.avisoPendiente) this.liquidar.emit();
  }

  pedirBorrador(): void {
    if (this.formulario.invalid && !this.datosAbiertos) this.alternarDatos();
    this.avisoPendiente = this.partidaSinAgregar();
    if (!this.avisoPendiente) this.guardarBorrador.emit();
  }

  alPresionarEnter(event: Event): void {
    // En venta, los productos se agregan al tocarlos; Enter solo guarda la edición de una línea.
    if (!this.editando) return;
    event.preventDefault();
    this.agregar();
  }
}
