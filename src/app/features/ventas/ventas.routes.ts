import { Routes } from '@angular/router';
import { paginaPlaceholder } from '../../shared/ui/pagina-placeholder';

export const VENTAS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'venta' },
  paginaPlaceholder('venta', 'Venta'),
  paginaPlaceholder('cobro', 'Cobro'),
  paginaPlaceholder('historial', 'Historial de ventas'),
];
