import { Routes } from '@angular/router';

export const PRODUCTOS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./productos-lista').then((m) => m.ProductosLista),
  },
  {
    path: 'nuevo',
    loadComponent: () => import('./producto-formulario').then((m) => m.ProductoFormulario),
  },
  {
    path: 'departamentos',
    loadComponent: () => import('./departamentos-pagina').then((m) => m.DepartamentosPagina),
  },
  {
    path: ':id',
    loadComponent: () => import('./producto-formulario').then((m) => m.ProductoFormulario),
  },
];
