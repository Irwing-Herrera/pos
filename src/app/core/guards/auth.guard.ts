import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '../session/session.service';

/** Exige un usuario con sesión iniciada; si no, manda a /sesion. */
export const authGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (session.usuario() === null) {
    await session.restaurar();
  }
  return session.usuario() !== null || router.createUrlTree(['/sesion']);
};
