import type { SesionStore } from './puertos';

export function crearCerrarSesion(sesion: SesionStore) {
  return {
    ejecutar(): void {
      sesion.cerrar();
    },
  };
}
