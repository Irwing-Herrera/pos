import { Routes } from '@angular/router';
import { paginaPlaceholder } from '../../shared/ui/pagina-placeholder';

export const CAJA_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'apertura' },
  paginaPlaceholder('apertura', 'Apertura de caja'),
  paginaPlaceholder('movimientos', 'Movimientos de caja'),
  paginaPlaceholder('corte', 'Corte de caja'),
];
