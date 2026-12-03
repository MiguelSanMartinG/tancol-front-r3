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
  repartoAbierto = false;
  /** Alto disponible para la caja (px); null = la página crece y hace scroll como antes. */
  altoCaja: number | null = null;
  @ViewChild('cajaEl') private cajaEl?: ElementRef<HTMLElement>;
  private medicion: ReturnType<typeof setTimeout> | undefined;

  /** Con todo plegado la caja ocupa la pantalla; al desplegar algo vuelve el scroll de la página. */
  get todoPlegado(): boolean {
    return !this.datosAbiertos && !this.totalizadorAbierto && !this.repartoAbierto;
  }

  alternarDatos(): void {
    this.datosAbiertos = !this.datosAbiertos;
    this.medirAlto();
  }

  alPlegar(seccion: 'totalizador' | 'reparto', abierto: boolean): void {
    if (seccion === 'totalizador') this.totalizadorAbierto = abierto;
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
      // En pantallas angostas (columnas apiladas) o bajas, o con algo desplegado, la página hace scroll normal.
      if (!el || !this.todoPlegado || window.innerWidth < 1100 || window.innerHeight < 640) {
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
    if (CajaFormComponent.modoCompleto) document.body.classList.add('tc-caja-completa');
  }

  ngOnDestroy(): void {
    // Al salir de la caja se quitan las clases; si se abre otra liquidación en la caja, ngOnInit las vuelve a poner.
    clearTimeout(this.medicion);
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
    if (!a.producto && !this.tocados.has('producto')) {
      const id = this.getProductoRutaDefault();
      if (id) { a.producto = id; cambioPrecio = true; }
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
    } catch {
      /* sin almacenamiento: el destacado dura mientras la pantalla esté abierta */
    }
  }

  /** Destacados primero (en el orden del catálogo) y luego el resto. */
  get productosOrdenados() {
    const lista = this.listaProductos || [];
    return [...lista.filter((p) => this.esDestacado(p.value)), ...lista.filter((p) => !this.esDestacado(p.value))];
  }

  /** Hay una partida capturada a la izquierda con cantidad (aún no está en el carrito). */
  get hayCaptura(): boolean {
    return !this.readonly && !this.editando && !!this.activa?.producto && Number(this.activa?.cantidad) > 0;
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
    if (this.editando) return 'Estás editando una partida: guarda los cambios o cancela la edición antes de continuar.';
    if (this.activa && Number(this.activa.cantidad) > 0) {
      return 'La partida de la izquierda no está en el carrito: agrégala o deja la cantidad en 0.';
    }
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
    event.preventDefault();
    this.agregar();
  }
}
