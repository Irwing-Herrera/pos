import type { SesionStore } from '../sesion/application/puertos';
import { AplicacionError } from './errores';

/** Exige una sesión de administrador. Se llama dentro de cada caso de uso restringido. */
export function exigirAdministrador(sesion: SesionStore): void {
  if (sesion.actual()?.rol !== 'administrador') {
    throw new AplicacionError('SIN_PERMISO', 'Solo un administrador puede hacer esta acción.');
  }
}
