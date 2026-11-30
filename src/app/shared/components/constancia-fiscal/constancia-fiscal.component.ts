import { HttpClient, HttpContext } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { SKIP_ERROR_DIALOG, SKIP_LOADING } from '@core/auth.interceptor';
import { DatePipe } from '@angular/common';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { FileDropComponent } from '../file-drop/file-drop.component';
import { ConstanciaFiscalGrupo } from './constancia-fiscal';

const DIAS_POR_VENCER = 30;
const ACCEPT = '.pdf,image/png,image/jpeg';
const ACCEPT_LABEL = 'PDF, JPG o PNG';
const MAX_MB = 10;

/**
 * Pestaña «Documentos» de clientes y proveedores, con el mismo diseño que la de empleados:
 * lista a la izquierda (gris sin archivo, verde cargado, rojo vencido) y a la derecha el archivo
 * con vista previa, Reemplazar / Quitar, fecha de emisión y «Tiene vigencia». Opcional.
 */
@Component({
  selector: 'app-constancia-fiscal',
  imports: [ReactiveFormsModule, AppPrimengModule, FileDropComponent, DatePipe],
  templateUrl: './constancia-fiscal.component.html',
  styleUrl: './constancia-fiscal.component.scss',
})
export class ConstanciaFiscalComponent implements OnInit {
  readonly grupo = input.required<ConstanciaFiscalGrupo>();
  /** 'cliente' o 'proveedor': de ahí se descarga el archivo guardado. */
  readonly base = input.required<'cliente' | 'proveedor'>();
  readonly readonly = input(false);

  readonly accept = ACCEPT;
  readonly acceptLabel = ACCEPT_LABEL;
  readonly maxMb = MAX_MB;
  readonly diasPorVencer = DIAS_POR_VENCER;
  readonly error = signal<string | null>(null);
  readonly vista = signal<{ url: string; segura: SafeResourceUrl; tipo: 'pdf' | 'img' | 'otro'; nombre: string } | null>(null);

  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private urlNuevo: { file: File; url: string } | null = null;
  private guardado: { nombre: string; url: string; tipo: string } | null = null;
  private turno = 0;

  ngOnInit(): void {
    this.grupo().valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.actualizarVista());
    this.actualizarVista();
    this.destroyRef.onDestroy(() => {
      if (this.urlNuevo) URL.revokeObjectURL(this.urlNuevo.url);
      if (this.guardado) URL.revokeObjectURL(this.guardado.url);
    });
  }

  tieneArchivo(): boolean {
    const v = this.grupo().getRawValue();
    return v.archivoNuevo instanceof File || !!v.archivo;
  }

  vigencia(): 'vencido' | 'porVencer' | 'vigente' | null {
    const v = this.grupo().getRawValue();
    if (!v.tieneVigencia || !(v.fechaVigencia instanceof Date)) return null;
    const hoy = new Date();
    const a = Date.UTC(v.fechaVigencia.getFullYear(), v.fechaVigencia.getMonth(), v.fechaVigencia.getDate());
    const b = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const dias = Math.round((a - b) / 86_400_000);
    return dias < 0 ? 'vencido' : dias <= DIAS_POR_VENCER ? 'porVencer' : 'vigente';
  }

  icono(): string {
    const v = this.vigencia();
    if (v === 'vencido') return 'pi pi-times-circle';
    if (v === 'porVencer') return 'pi pi-clock';
    return this.tieneArchivo() ? 'pi pi-check-circle' : 'pi pi-circle';
  }

  estado(): string {
    const v = this.vigencia();
    if (v === 'vencido') return 'Vencido';
    if (v === 'porVencer') return 'Por vencer';
    return this.tieneArchivo() ? 'Cargado' : 'Sin archivo · opcional';
  }

  alElegir(file: File | null): void {
    this.grupo().controls.archivoNuevo.setValue(file);
    this.grupo().markAsDirty();
  }

  alReemplazar(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const valido = /\.(pdf|png|jpe?g)$/i.test(file.name) || ['application/pdf', 'image/png', 'image/jpeg'].includes(file.type);
    if (!valido) return this.error.set(`Formato no permitido. Usa ${ACCEPT_LABEL}.`);
    if (file.size > MAX_MB * 1024 * 1024) return this.error.set(`El archivo pesa más de ${MAX_MB} MB.`);
    this.error.set(null);
    this.alElegir(file);
  }

  quitar(): void {
    this.error.set(null);
    const c = this.grupo().controls;
    if (c.archivoNuevo.value) c.archivoNuevo.setValue(null);
    else c.archivo.setValue(null);
    this.grupo().markAsDirty();
  }

  alCambiarVigencia(): void {
    const c = this.grupo().controls;
    if (!c.tieneVigencia.value) c.fechaVigencia.setValue(null);
  }

  private actualizarVista(): void {
    const turno = ++this.turno;
    const v = this.grupo().getRawValue();
    if (v.archivoNuevo instanceof File) {
      if (this.urlNuevo?.file !== v.archivoNuevo) {
        if (this.urlNuevo) URL.revokeObjectURL(this.urlNuevo.url);
        this.urlNuevo = { file: v.archivoNuevo, url: URL.createObjectURL(v.archivoNuevo) };
      }
      return this.poner(this.urlNuevo.url, v.archivoNuevo.type, v.archivoNuevo.name);
    }
    if (!v.archivo) return this.vista.set(null);
    if (this.guardado?.nombre === v.archivo) return this.poner(this.guardado.url, this.guardado.tipo, v.archivo);
    this.vista.set(null);
    const nombre = v.archivo;
    const context = new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_DIALOG, true);
    this.http.get(`${this.base()}/documentos/archivo/${encodeURIComponent(nombre)}`, { responseType: 'blob', context }).subscribe({
      next: (blob) => {
        if (this.guardado) URL.revokeObjectURL(this.guardado.url);
        this.guardado = { nombre, url: URL.createObjectURL(blob), tipo: blob.type };
        if (turno === this.turno) this.poner(this.guardado.url, blob.type, nombre);
      },
      error: () => {
        if (turno === this.turno) this.vista.set({ url: '', segura: '', tipo: 'otro', nombre });
      },
    });
  }

  private poner(url: string, mime: string, nombre: string): void {
    const n = nombre.toLowerCase();
    const tipo = mime === 'application/pdf' || n.endsWith('.pdf') ? 'pdf' : mime.startsWith('image/') || /\.(png|jpe?g)$/.test(n) ? 'img' : 'otro';
    this.vista.set({ url, segura: this.sanitizer.bypassSecurityTrustResourceUrl(url), tipo, nombre });
  }
}
