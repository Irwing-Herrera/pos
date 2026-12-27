import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { configuracionPendienteGuard, instalacionGuard } from './core/guards/instalacion.guard';
import { turnoAbiertoGuard } from './core/guards/turno-abierto.guard';

export const routes: Routes = [
  {
    path: 'configuracion-inicial',
    canActivate: [configuracionPendienteGuard],
    loadChildren: () =>
      import('./features/configuracion-inicial/configuracion-inicial.routes').then(
        (m) => m.CONFIGURACION_INICIAL_ROUTES,
      ),
  },
  {
    path: 'sesion',
    canActivate: [instalacionGuard],
    loadChildren: () => import('./features/sesion/sesion.routes').then((m) => m.SESION_ROUTES),
  },
  {
    path: '',
    canActivate: [instalacionGuard, authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'ventas' },
      {
        path: 'ventas',
        canActivate: [turnoAbiertoGuard],
        loadChildren: () => import('./features/ventas/ventas.routes').then((m) => m.VENTAS_ROUTES),
      },
      {
        path: 'caja',
        loadChildren: () => import('./features/caja/caja.routes').then((m) => m.CAJA_ROUTES),
      },
      {
        path: 'productos',
        loadChildren: () =>
          import('./features/productos/productos.routes').then((m) => m.PRODUCTOS_ROUTES),
      },
      {
        path: 'inventario',
        loadChildren: () =>
          import('./features/inventario/inventario.routes').then((m) => m.INVENTARIO_ROUTES),
      },
      {
        path: 'reportes',
        loadChildren: () =>
          import('./features/reportes/reportes.routes').then((m) => m.REPORTES_ROUTES),
      },
      {
        path: 'usuarios',
        loadChildren: () =>
          import('./features/usuarios/usuarios.routes').then((m) => m.USUARIOS_ROUTES),
      },
      {
        path: 'configuracion',
        loadChildren: () =>
          import('./features/configuracion/configuracion.routes').then(
            (m) => m.CONFIGURACION_ROUTES,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
