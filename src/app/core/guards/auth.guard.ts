import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '../session/session.service';

/** Exige un usuario con sesión iniciada; si no, manda a /sesion. */
export const authGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.usuario() !== null || inject(Router).createUrlTree(['/sesion']);
};
