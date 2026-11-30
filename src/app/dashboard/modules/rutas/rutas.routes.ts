import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'principal',
    loadComponent: () => import('./principal/principal.component').then( comp => comp.PrincipalComponent)
  },
  {
    path:'crear',
    loadComponent: () => import('./registrar/registrar.component').then(comp => comp.RegistrarComponent)
  },
  {
    path:'actualizar/:id',
    loadComponent: () => import('./editar/editar.component').then(comp => comp.EditarComponent)
  },
  { path: 'detalle/:id', loadComponent: () => import('./editar/editar.component').then(comp => comp.EditarComponent), data: { soloLectura: true } },
  {
    path: 'metas-ventas/:idRuta',
    loadComponent: () => import('../metas-ventas/rutas/metas-ruta.component').then((comp) => comp.MetasRutaComponent),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'principal'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class RutasRoutingModule { }