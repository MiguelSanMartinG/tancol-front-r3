import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { HeaderComponent } from '@shared/components/header/header.component';
import { ClienteApiService } from '../services/cliente.service';
import { ClienteResponse } from '../services/cliente.response';
import { NuestrosProductosService } from '../../nuestros-productos/service/nuestros-productos.service';
import { RutasApiService } from '../../rutas/services/rutas-api.service';
import { TipoClienteApiService } from '../../tipo-cliente/services/tipo-cliente.api.service';
import { MessageService } from 'primeng/api';
import { forkJoin, switchMap } from 'rxjs';
import { PrecioClienteDTO, PrecioClienteProductoService } from '../services/precio-cliente-producto.service';

interface SelectOption {
  label: string;
  value: string;
  precio?: number;
}

@Component({
  selector: 'app-precios',
  standalone: true,
  templateUrl: './precios.component.html',
  imports: [CommonModule, FormsModule, AppPrimengModule, HeaderComponent],
  styleUrl: './precios.component.scss',
})
export class PreciosComponent {
  private clientesApi = inject(ClienteApiService);
  private productosApi = inject(NuestrosProductosService);
  private rutasApi = inject(RutasApiService);
  private tiposClienteApi = inject(TipoClienteApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private precioService = inject(PrecioClienteProductoService);
  private messageService = inject(MessageService);

  clientes = signal<ClienteResponse[]>([]);
  clientesSeleccionados = signal<string[]>([]);
  productosSeleccionados = signal<string[]>([]);
  rutasSeleccionadas = signal<string[]>([]);
  tiposClienteSeleccionados = signal<string[]>([]);
  preciosCliente = signal<Record<string, number>>({});
  /** Precio vigente por cliente y producto (solo los clientes con precio propio). */
  private preciosVigentes = signal<Map<string, Map<string, number>>>(new Map());
  guardando = signal(false);

  rutas: SelectOption[] = [];
  tiposCliente: SelectOption[] = [];
  productos = signal<SelectOption[]>([]);

  productosSeleccionadosLista = computed(() =>
    this.productos().filter(producto => this.productosSeleccionados().includes(producto.value))
  );

  clientesFiltrados = computed(() => this.clientes().filter(cliente => {
    const rutaIds = this.rutasSeleccionadas();
    const tipoIds = this.tiposClienteSeleccionados();
    const coincideRuta = !rutaIds.length || rutaIds.includes(cliente.rutaAsociada?.id);
    const tipoId = cliente.tipoDeCliente?.idTipoCliente;
    const coincideTipo = !tipoIds.length || tipoIds.includes(tipoId);
    return coincideRuta && coincideTipo;
  }).map(cliente => ({
    label: cliente.nombreComercial,
    value: cliente.id,
  })));

  /**
   * Precio que hoy pagan los clientes seleccionados por un producto: su precio propio o, si no tienen,
   * el precio base. Si varía entre clientes se muestra el rango.
   */
  precioActual(productoId: string, precioBase: number | undefined): string {
    const clientes = this.clientesSeleccionados();
    if (!clientes.length) return '—';
    const vigentes = this.preciosVigentes();
    const valores = clientes.map(id => vigentes.get(id)?.get(productoId) ?? precioBase ?? 0);
    const min = Math.min(...valores);
    const max = Math.max(...valores);
    const f = (v: number) => v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return min === max ? f(min) : `${f(min)} – ${f(max)}`;
  }

  private cargarPreciosVigentes() {
    this.precioService.getAll().subscribe(resp => {
      const mapa = new Map<string, Map<string, number>>();
      for (const precio of resp ?? []) {
        const idCliente = precio.cliente?.idCliente;
        const idProducto = precio.producto?.idProductoComercial;
        if (!idCliente || !idProducto) continue;
        if (!mapa.has(idCliente)) mapa.set(idCliente, new Map());
        mapa.get(idCliente)!.set(idProducto, Number(precio.descuento) || 0);
      }
      this.preciosVigentes.set(mapa);
    });
  }

  constructor() {
    this.cargarPreciosVigentes();
    this.clientesApi.getAllFilter('?enabled=true').subscribe(resp => this.clientes.set(resp));
    this.productosApi.getAllFilter('?enabled=true').subscribe(resp => {
      this.productos.set(resp.map(producto => ({
        label: producto.nombre,
        value: producto.idProductoComercial,
        precio: producto.precio,
      })));
    });
    this.rutasApi.getAllFilter('?enabled=true').subscribe(resp => {
      this.rutas = resp.map(ruta => ({ label: ruta.nombre, value: ruta.id }));
    });
    this.tiposClienteApi.getAllFilter('?enabled=true').subscribe(resp => {
      this.tiposCliente = resp.map(tipo => ({
        label: tipo.nombre,
        value: tipo.idTiposClientes ?? tipo.idTipoCliente,
      }));
    });
  }

  actualizarClientesSeleccionados(values: (string | SelectOption)[]) {
    const ids = values.map(value => typeof value === 'string' ? value : value.value);
    const disponibles = new Set(this.clientesFiltrados().map(cliente => cliente.value));
    this.clientesSeleccionados.set(ids.filter(id => disponibles.has(id)));
  }

  /** Hay filtro de ruta o de tipo de cliente. */
  hayFiltro = computed(() => this.rutasSeleccionadas().length > 0 || this.tiposClienteSeleccionados().length > 0);

  /** Elige de una vez todos los clientes que deja ver el filtro de ruta o tipo. */
  usarClientesFiltrados() {
    this.clientesSeleccionados.set(this.clientesFiltrados().map(cliente => cliente.value));
  }

  actualizarProductosSeleccionados(values: (string | SelectOption)[]) {
    const ids = values.map(value => typeof value === 'string' ? value : value.value);
    const precios = { ...this.preciosCliente() };
    ids.forEach(id => precios[id] ??= 0);
    Object.keys(precios).filter(id => !ids.includes(id)).forEach(id => delete precios[id]);
    this.productosSeleccionados.set(ids);
    this.preciosCliente.set(precios);
  }

  eliminarProducto(id: string) {
    this.actualizarProductosSeleccionados(
      this.productosSeleccionados().filter(productoId => productoId !== id)
    );
  }

  actualizarPrecioCliente(id: string, precio: number) {
    this.preciosCliente.update(precios => ({ ...precios, [id]: Number(precio) || 0 }));
  }

  guardarAsignacion() {
    const clientes = this.clientesSeleccionados();
    const productos = this.productosSeleccionadosLista();

    if (!clientes.length || !productos.length) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Información incompleta',
        detail: 'Selecciona al menos un cliente y un producto.',
      });
      return;
    }

    this.guardando.set(true);
    // Un mismo id agrupa en el historial todos los clientes de esta asignación masiva.
    const operacion = crypto.randomUUID();
    forkJoin(clientes.map(idCliente =>
      this.precioService.getAllFilter(`?idCliente=${idCliente}`).pipe(
        switchMap(preciosActuales => {
          const actuales = new Map(
            (preciosActuales ?? []).map(precio => [precio.producto?.idProductoComercial, precio.idPrecio])
          );
          const seleccionados = new Set(productos.map(producto => producto.value));
          // El back reemplaza la lista completa de precios del cliente: se conservan los demás productos
          // que ya tenía, para que la asignación masiva no borre sus otros precios.
          const conservados: PrecioClienteDTO[] = (preciosActuales ?? [])
            .filter(precio => precio.producto?.idProductoComercial && !seleccionados.has(precio.producto.idProductoComercial))
            .map(precio => ({
              descuento: precio.descuento,
              idPrecioCliente: precio.idPrecio,
              idProducto: precio.producto.idProductoComercial,
            }));
          const body: PrecioClienteDTO[] = [...conservados, ...productos.map(producto => ({
            descuento: this.preciosCliente()[producto.value] ?? 0,
            idPrecioCliente: actuales.get(producto.value) ?? null,
            idProducto: producto.value,
          }))];
          return this.precioService.update(body, idCliente, { operacion });
        })
      )
    )).subscribe({
      next: () => {
        this.guardando.set(false);
        this.cargarPreciosVigentes();
        this.messageService.add({
          severity: 'success',
          summary: 'Asignación guardada',
          detail: `Se actualizaron ${clientes.length} cliente(s).`,
        });
      },
      error: () => {
        this.guardando.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error al guardar',
          detail: 'No fue posible completar la asignación masiva.',
        });
      },
    });
  }

  goToClientes() {
    this.router.navigate(['../principal'], { relativeTo: this.route });
  }
}
