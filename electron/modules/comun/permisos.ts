import type { UsuarioSesion } from '../../../shared/types/pos-api';
import type { SesionStore } from '../sesion/application/puertos';
import { AplicacionError } from './errores';

/** Exige una sesión abierta. Se llama dentro de cada caso de uso, no solo en la interfaz. */
export function exigirSesion(sesion: SesionStore): UsuarioSesion {
  const usuario = sesion.actual();
  if (!usuario) {
    throw new AplicacionError('SIN_PERMISO', 'Inicia sesión para continuar.');
  }
  return usuario;
}

/** Exige una sesión de administrador. Se llama dentro de cada caso de uso restringido. */
export function exigirAdministrador(sesion: SesionStore): UsuarioSesion {
  const usuario = exigirSesion(sesion);
  if (usuario.rol !== 'administrador') {
    throw new AplicacionError('SIN_PERMISO', 'Solo un administrador puede hacer esta acción.');
  }
  return usuario;
}
