import type { UsuarioResumen } from '../../../../shared/types/pos-api';
import type { UsuariosRepository } from './puertos';

/** Caso de uso: usuarios que aparecen en la pantalla de inicio de sesión. Nunca regresa la credencial. */
export function crearListarUsuariosActivos(usuarios: UsuariosRepository) {
  return {
    ejecutar(): readonly UsuarioResumen[] {
      return usuarios.listarActivos().map(({ id, nombre, usuario, rol }) => ({ id, nombre, usuario, rol }));
    },
  };
}
