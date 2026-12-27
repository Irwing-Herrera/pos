import { Routes } from '@angular/router';

export const CONFIGURACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./configuracion-pagina').then((m) => m.ConfiguracionPagina),
  },
];
