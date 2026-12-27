import { Routes } from '@angular/router';

export const CAJA_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'apertura' },
  {
    path: 'apertura',
    loadComponent: () => import('./apertura-caja').then((m) => m.AperturaCaja),
  },
  {
    path: 'movimientos',
    loadComponent: () => import('./movimientos-caja').then((m) => m.MovimientosCaja),
  },
  {
    path: 'corte',
    loadComponent: () => import('./corte-caja').then((m) => m.CorteCaja),
  },
];
