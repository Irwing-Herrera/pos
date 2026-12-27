import type { UsuarioSesion } from '../../../../shared/types/pos-api';
import type { SesionStore } from '../application/puertos';

/** Adaptador en memoria: la sesión vive mientras la app está abierta y nunca se escribe en disco. */
export function crearSesionMemoria(): SesionStore {
  let actual: UsuarioSesion | null = null;

  return {
    actual: () => actual,
    iniciar: (usuario) => {
      actual = usuario;
    },
    cerrar: () => {
      actual = null;
    },
  };
}
