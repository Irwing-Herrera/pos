import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '../session/session.service';

/** Exige un turno abierto para vender; si no, manda a la apertura de caja. */
export const turnoAbiertoGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return session.turnoAbierto() || inject(Router).createUrlTree(['/caja/apertura']);
};
