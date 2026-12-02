import { CommonModule } from '@angular/common';
import { RequiredMarkerDirective } from '@shared/directive/required-marker.directive';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AsignacionPermisoAvanzado, PermisoAvanzado, PermisosAvanzadosService } from '@app/core/services/permisos-avanzados.service';
import { AppPrimengModule } from '@shared/app-primeng/app-primeng.module';
import { BotonRegresarComponent } from '@shared/components/boton-regresar/boton-regresar.component';
import { HeaderComponent } from '@shared/components/header/header.component';
import { DialogEliminarComponent } from '@shared/components/dialog-eliminar/dialog-eliminar.component';
import { MessageService } from 'primeng/api';
import { EmpleadoApiService } from '../../empleados/services/empleado.api.service';

@Component({
  selector: 'app-permisos-avanzados',
  imports: [RequiredMarkerDirective, CommonModule, ReactiveFormsModule, AppPrimengModule, BotonRegresarComponent, HeaderComponent, DialogEliminarComponent],
  templateUrl: './principal.component.html',
})
export class PrincipalComponent implements OnInit {
  private fb = inject(FormBuilder);
  private permisosService = inject(PermisosAvanzadosService);
  private empleadosService = inject(EmpleadoApiService);
  private messageService = inject(MessageService);

  catalogo: PermisoAvanzado[] = [];
  asignaciones: AsignacionPermisoAvanzado[] = [];
  empleados: any[] = [];
  formulario = this.fb.group({ empleadoId: ['', Validators.required], codigo: ['', Validators.required] });

  ngOnInit() {
    this.permisosService.listarCatalogo().subscribe((items) => this.catalogo = items);
    this.empleadosService.getAllFilter('?enabled=true').subscribe((items) => this.empleados = items);
    this.cargarAsignaciones();
  }

  cargarAsignaciones() {
    this.permisosService.listarAsignaciones().subscribe((items) => this.asignaciones = items);
  }

  asignar() {
    if (this.formulario.invalid) { this.formulario.markAllAsTouched(); return; }
    const { empleadoId, codigo } = this.formulario.getRawValue();
    this.permisosService.asignar(empleadoId!, codigo!).subscribe(() => {
      this.messageService.add({ severity: 'success', summary: 'Permiso asignado' });
      this.formulario.reset({ empleadoId: '', codigo: '' });
      this.cargarAsignaciones();
    });
  }

  /** Asignación que se va a retirar; abre la confirmación. */
  readonly porQuitar = signal<AsignacionPermisoAvanzado | null>(null);
  readonly quitando = signal(false);

  pedirQuitar(asignacion: AsignacionPermisoAvanzado) {
    this.porQuitar.set(asignacion);
  }

  quitar() {
    const asignacion = this.porQuitar();
    if (!asignacion || this.quitando()) return;
    this.quitando.set(true);
    this.permisosService.quitar(asignacion.id).subscribe({
      next: () => {
        this.quitando.set(false);
        this.porQuitar.set(null);
        this.messageService.add({ severity: 'success', summary: 'Permiso retirado' });
        this.cargarAsignaciones();
      },
      error: () => this.quitando.set(false),
    });
  }

  nombreEmpleado(empleado: any) {
    return [empleado.nombre, empleado.apellidoPaterno, empleado.apellidoMaterno].filter(Boolean).join(' ');
  }
}
