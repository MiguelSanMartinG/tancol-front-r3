import { salidaLiquidacionGuard } from './salida/salida';
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'principal',
    loadComponent: () => import('./principal/principal.component').then((c) => c.PrincipalComponent),
  },
  {
    path: 'crear',
    loadComponent: () => import('./registrar/registrar.component').then((c) => c.RegistrarComponent),
    canDeactivate: [salidaLiquidacionGuard],
  },
  {
    // PROPUESTA: registrar liquidación con diseño de caja (no reemplaza a «crear»).
    path: 'caja',
    loadComponent: () => import('./caja/caja-page.component').then((c) => c.CajaPageComponent),
    canDeactivate: [salidaLiquidacionGuard],
  },
  {
    // PROPUESTA: abrir una liquidación existente (pendiente o de la bitácora) en la caja.
    path: 'caja/:id',
    loadComponent: () => import('./caja/caja-editar-page.component').then((c) => c.CajaEditarPageComponent),
    canDeactivate: [salidaLiquidacionGuard],
  },
  {
    path: 'actualizar/:id',
    loadComponent: () => import('./actualizar/actualizar.component').then((c) => c.ActualizarComponent),
    canDeactivate: [salidaLiquidacionGuard],
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'principal',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class LiquidacionRoutingModule {}
