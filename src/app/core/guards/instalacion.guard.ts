import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { InstalacionService } from '../instalacion/instalacion.service';

/** Sin administrador configurado, la app solo deja entrar a la configuración inicial. */
export const instalacionGuard: CanActivateFn = async () => {
  const instalacion = inject(InstalacionService);
  const router = inject(Router);

  const estado = await instalacion.estado();
  return !estado.ok || estado.data.configurada || router.createUrlTree(['/configuracion-inicial']);
};

/** Una vez configurada la instalación, la configuración inicial ya no se muestra. */
export const configuracionPendienteGuard: CanActivateFn = async () => {
  const instalacion = inject(InstalacionService);
  const router = inject(Router);

  const estado = await instalacion.estado();
  return !estado.ok || !estado.data.configurada || router.createUrlTree(['/sesion']);
};
