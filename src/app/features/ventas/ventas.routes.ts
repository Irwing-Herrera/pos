import { Routes } from '@angular/router';
import { turnoAbiertoGuard } from '../../core/guards/turno-abierto.guard';

export const VENTAS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'venta' },
  {
    // Vender y cobrar exigen turno abierto (CAJ-01). El historial se puede consultar sin turno.
    path: 'venta',
    canActivate: [turnoAbiertoGuard],
    loadComponent: () => import('./venta-pagina').then((m) => m.VentaPagina),
  },
  {
    path: 'cobro',
    canActivate: [turnoAbiertoGuard],
    loadComponent: () => import('./cobro-pagina').then((m) => m.CobroPagina),
  },
  {
    path: 'historial',
    loadComponent: () => import('./historial-pagina').then((m) => m.HistorialPagina),
  },
];
